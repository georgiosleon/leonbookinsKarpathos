package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.leonsoft.models.Booking;
import com.leonsoft.models.BookingStatus;
import com.leonsoft.models.Asset;
import com.leonsoft.models.User;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.UserRepository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class BookingsServiceTest {

    @Mock
    private BookingRepository bookingRepository;


    @Mock
    private AssetService resourceService;

    @Mock
    private CustomerTypeService customerTypeService;

    @Mock
    private BookingAgencyService bookingAgencyService;

    @Mock
    private GuestCountOptionService guestCountOptionService;

    @Mock
    private UserRepository userRepository;

    @Mock
    private FinancialLedgerService financialsService;

    @Mock
    private TransactionTemplate transactionTemplate;


    private BookingsService bookingsService;

    @BeforeEach
    void setUp() {
        org.springframework.mock.env.MockEnvironment env = new org.springframework.mock.env.MockEnvironment();
        env.setProperty("booking.availability.rooms.prevent-overlap", "true");

        bookingsService = new BookingsService(
              bookingRepository, resourceService, customerTypeService, bookingAgencyService, guestCountOptionService,
              new BookingAvailabilityPolicy(env), new BookingOverlapChecker(bookingRepository), new CurrentUserProvider(userRepository), financialsService, transactionTemplate, org.mockito.Mockito.mock(AuditService.class));
        User admin = new User();
        admin.setId(1);
        admin.setUsername("admin");
        admin.setRole("ADMIN");
        admin.setActive(true);
        lenient().when(userRepository.findByUsername("admin")).thenReturn(Optional.of(admin));
        lenient().when(resourceService.namesById()).thenReturn(java.util.Map.of());
        lenient().when(customerTypeService.namesById()).thenReturn(java.util.Map.of());
        lenient().when(bookingAgencyService.requireExisting(any())).thenAnswer(inv -> {
            String id = inv.getArgument(0);
            return new com.leonsoft.models.BookingAgencyOption(id, id, null, true, 1);
        });
        lenient().doNothing().when(financialsService).replaceLines(any(), any());
        lenient().doNothing().when(financialsService).loadTotals(any(com.leonsoft.models.Booking.class));
        lenient().doNothing().when(financialsService).loadTotals(any(java.util.List.class));
        lenient().when(transactionTemplate.execute(any())).thenAnswer(inv -> {
            org.springframework.transaction.support.TransactionCallback<?> cb = inv.getArgument(0);
            return cb.doInTransaction(null);
        });
        lenient().when(guestCountOptionService.requireExistingByValue(any())).thenAnswer(inv -> {
            Integer v = inv.getArgument(0);
            return new com.leonsoft.models.GuestCountOptionValue(v, v + " guests", "👤");
        });
        SecurityContextHolder.getContext().setAuthentication(
              new UsernamePasswordAuthenticationToken("admin", "n/a",
                    AuthorityUtils.createAuthorityList("ROLE_ADMIN")));
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void createNormalizesDatesAndRecalculatesNightsAndBalance() {
        Booking booking = booking("20/06/2026", "23/06/2026");
        booking.setNumOfNights(99);
        booking.setGrossTotal(new java.math.BigDecimal("100.0"));
        when(resourceService.requireExisting("APT2"))
              .thenReturn(new Asset("APT2", "rooms", "APT 2"));

        when(bookingRepository.save(any(Booking.class))).thenAnswer(invocation -> {
            Booking saved = invocation.getArgument(0);
            assertEquals(java.time.LocalDate.parse("2026-06-20"), saved.getStartDate());
            assertEquals(java.time.LocalDate.parse("2026-06-23"), saved.getEndDate());
            assertEquals(3, saved.getNumOfNights());
            assertEquals(new java.math.BigDecimal("100.00"), saved.getGrossTotal());
            return saved;
        });

        Booking result = bookingsService.create(booking, requestFor(booking));

        assertNotNull(result.getId());
        assertEquals(java.time.LocalDate.parse("2026-06-20"), result.getStartDate());
        assertEquals(java.time.LocalDate.parse("2026-06-23"), result.getEndDate());
        assertEquals(3, result.getNumOfNights());
        assertEquals(new java.math.BigDecimal("100.00"), result.getGrossTotal());
        assertEquals("APT 2", result.getAssetName());
        verify(financialsService).replaceLines(any(), any(), any(), any());
        verify(financialsService).loadTotals(any(com.leonsoft.models.Booking.class));
    }

    @Test
    void updateKeepsOriginalRequestTimestampAndOwner() {
        User regular = new User();
        regular.setId(2);
        regular.setUsername("user");
        regular.setRole("OPERATOR");
        regular.setActive(true);
        when(userRepository.findByUsername("user")).thenReturn(Optional.of(regular));
        SecurityContextHolder.getContext().setAuthentication(
              new UsernamePasswordAuthenticationToken("user", "n/a",
                    AuthorityUtils.createAuthorityList("ROLE_OPERATOR")));

        LocalDateTime createdAt = LocalDateTime.of(2026, 1, 2, 3, 4);
        User originalOwner = new User();
        originalOwner.setId(99);
        originalOwner.setUsername("creator");
        Booking existing = new Booking();
        existing.setRequestDateTime(createdAt);
        existing.setUser(originalOwner);
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.of(existing));
        when(bookingRepository.save(any(Booking.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Booking update = booking("20/06/2026", "22/06/2026");
        update.setId("booking-1");
        when(resourceService.requireExisting("APT2"))
              .thenReturn(new Asset("APT2", "rooms", "APT 2"));

        Booking result = bookingsService.update(update, requestFor(update));

        assertEquals(createdAt, result.getRequestDateTime());
        assertEquals(originalOwner, result.getUser());
        assertEquals("APT 2", result.getAssetName());
        verify(bookingRepository).save(update);
    }

    @Test
    void updateReturnsNotFoundWhenBookingDoesNotExist() {
        when(bookingRepository.findById("missing")).thenReturn(Optional.empty());
        Booking update = new Booking();
        update.setId("missing");

        ResponseStatusException exception = assertThrows(
              ResponseStatusException.class, () -> bookingsService.update(update, requestFor(update)));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
    }

    @Test
    void rejectsOverlappingRoomBookingWhenRoomFlagIsEnabled() {
        Booking existing = savedBooking("existing", "2026-06-20", "2026-06-23", "active");
        when(resourceService.requireExisting("APT2"))
              .thenReturn(new Asset("APT2", "rooms", "APT 2"));
        when(bookingRepository.findByAssetIdAndStatusIn("APT2", BookingStatus.BLOCKING))
              .thenReturn(List.of(existing));

        Booking overlap = booking("22/06/2026", "24/06/2026", "active");
        ResponseStatusException exception = assertThrows(
              ResponseStatusException.class,
              () -> bookingsService.create(overlap, requestFor(overlap)));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        verify(bookingRepository, never()).save(any(Booking.class));
    }


    @Test
    void cancelledBookingsDoNotBlockAvailability() {
        when(resourceService.requireExisting("APT2"))
              .thenReturn(new Asset("APT2", "rooms", "APT 2"));
        when(bookingRepository.save(any(Booking.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Booking cancelled = booking("22/06/2026", "24/06/2026", "cancelled");
        assertNotNull(bookingsService.create(cancelled, requestFor(cancelled)).getId());
        verify(bookingRepository, never())
              .findByAssetIdAndStatusIn("APT2", BookingStatus.BLOCKING);
    }

    @Test
    void getAllReturnsBookingsWithoutMutatingDates() {
        Booking legacyBooking = savedBooking("legacy", "20/11/2026", "23/11/2026", "active");
        Booking isoBooking = savedBooking("iso", "2026-11-24", "2026-11-27", "active");
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(legacyBooking, isoBooking));
        when(resourceService.namesById()).thenReturn(java.util.Map.of("APT2", "APT 2"));

        List<Booking> bookings = bookingsService.getAll();

        assertEquals(java.time.LocalDate.of(2026, 11, 20), bookings.get(0).getStartDate());
        assertEquals(java.time.LocalDate.of(2026, 11, 23), bookings.get(0).getEndDate());
        assertEquals(java.time.LocalDate.parse("2026-11-24"), bookings.get(1).getStartDate());
        assertEquals(java.time.LocalDate.parse("2026-11-27"), bookings.get(1).getEndDate());
        assertEquals("APT 2", bookings.get(0).getAssetName());
        assertEquals("APT 2", bookings.get(1).getAssetName());
    }

    @Test
    void getAllForAuthenticatedUsersReturnsAllBookings() {
        User regular = new User();
        regular.setId(2);
        regular.setUsername("user");
        regular.setRole("OPERATOR");
        regular.setActive(true);
        when(userRepository.findByUsername("user")).thenReturn(Optional.of(regular));
        SecurityContextHolder.getContext().setAuthentication(
              new UsernamePasswordAuthenticationToken("user", "n/a",
                    AuthorityUtils.createAuthorityList("ROLE_OPERATOR")));

        Booking own = savedBooking("own", "2026-06-20", "2026-06-23", "active");
        own.setUser(regular);
        Booking other = savedBooking("other", "2026-06-24", "2026-06-26", "active");
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(own, other));
        when(resourceService.namesById()).thenReturn(java.util.Map.of("APT2", "APT 2"));

        List<Booking> bookings = bookingsService.getAll();

        assertEquals(2, bookings.size());
        assertEquals("APT 2", bookings.get(0).getAssetName());
        assertEquals("APT 2", bookings.get(1).getAssetName());
        verify(bookingRepository).findAllByOrderByStartDateAsc();
    }

    @Test
    void userCanUpdateAnyBooking() {
        User regular = new User();
        regular.setId(2);
        regular.setUsername("user");
        regular.setRole("OPERATOR");
        regular.setActive(true);
        when(userRepository.findByUsername("user")).thenReturn(Optional.of(regular));
        SecurityContextHolder.getContext().setAuthentication(
              new UsernamePasswordAuthenticationToken("user", "n/a",
                    AuthorityUtils.createAuthorityList("ROLE_OPERATOR")));

        Booking existing = savedBooking("booking-1", "2026-06-20", "2026-06-23", "active");
        existing.setUser(new User());
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.of(existing));
        when(resourceService.requireExisting("APT2"))
              .thenReturn(new Asset("APT2", "rooms", "APT 2"));
        when(bookingRepository.save(any(Booking.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Booking update = booking("21/06/2026", "23/06/2026");
        update.setId("booking-1");

        Booking result = bookingsService.update(update, requestFor(update));

        assertEquals(java.time.LocalDate.parse("2026-06-21"), result.getStartDate());
        verify(bookingRepository).save(any(Booking.class));
    }

    @Test
    void adminCanUpdateBookings() {
        Booking existing = savedBooking("booking-1", "2026-06-20", "2026-06-23", "active");
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.of(existing));
        when(resourceService.requireExisting("APT2"))
              .thenReturn(new Asset("APT2", "rooms", "APT 2"));
        when(bookingRepository.save(any(Booking.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Booking update = booking("21/06/2026", "23/06/2026");
        update.setId("booking-1");

        Booking result = bookingsService.update(update, requestFor(update));

        assertEquals(java.time.LocalDate.parse("2026-06-21"), result.getStartDate());
        verify(bookingRepository).save(any(Booking.class));
    }

    @Test
    void guestCannotDeleteBookings() {
        User guest = new User();
        guest.setId(3);
        guest.setUsername("guest");
        guest.setRole("GUEST");
        guest.setActive(true);
        when(userRepository.findByUsername("guest")).thenReturn(Optional.of(guest));
        SecurityContextHolder.getContext().setAuthentication(
              new UsernamePasswordAuthenticationToken("guest", "n/a",
                    AuthorityUtils.createAuthorityList("ROLE_GUEST")));

        Booking existing = savedBooking("booking-1", "2026-06-20", "2026-06-23", "active");
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.of(existing));

        ResponseStatusException exception = assertThrows(
              ResponseStatusException.class, () -> bookingsService.deleteObject("booking-1"));

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        verify(bookingRepository, never()).deleteById("booking-1");
    }

    @Test
    void createRejectsAnInactiveResource() {
        Asset inactive = new Asset("APT2", "rooms", "APT 2");
        inactive.setActive(false);
        when(resourceService.requireExisting("APT2")).thenReturn(inactive);

        Booking b2 = booking("20/06/2026", "23/06/2026");
        ResponseStatusException exception = assertThrows(
              ResponseStatusException.class, () -> bookingsService.create(b2, requestFor(b2)));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verify(bookingRepository, never()).save(any(Booking.class));
    }

    @Test
    void updateCanKeepTheSameResourceAfterItBecameInactive() {
        Booking existing = booking("20/06/2026", "23/06/2026");
        existing.setId("booking-1");
        Booking update = booking("20/06/2026", "23/06/2026");
        update.setId("booking-1");
        Asset inactive = new Asset("APT2", "rooms", "APT 2");
        inactive.setActive(false);
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.of(existing));
        when(resourceService.requireExisting("APT2")).thenReturn(inactive);
        when(bookingRepository.save(any(Booking.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Booking result = bookingsService.update(update, requestFor(update));

        assertEquals("APT2", result.getAssetId());
    }

    @Test
    void updateRejectsSwitchingToADifferentInactiveResource() {
        Booking existing = booking("20/06/2026", "23/06/2026");
        existing.setId("booking-1");
        Booking update = booking("20/06/2026", "23/06/2026");
        update.setId("booking-1");
        update.setAssetId("APT6");
        Asset inactive = new Asset("APT6", "rooms", "APT 6");
        inactive.setActive(false);
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.of(existing));
        when(resourceService.requireExisting("APT6")).thenReturn(inactive);

        ResponseStatusException exception = assertThrows(
              ResponseStatusException.class, () -> bookingsService.update(update, requestFor(update)));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verify(bookingRepository, never()).save(any(Booking.class));
    }

    @Test
    void rejectsUnknownAgency() {
        Booking booking = booking("20/06/2026", "23/06/2026", "active");
        booking.setAgency("nope");
        when(resourceService.requireExisting("APT2")).thenReturn(new Asset("APT2", "rooms", "APT 2"));
        when(bookingAgencyService.requireExisting("nope"))
                .thenThrow(new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected agency does not exist."));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> bookingsService.create(booking, requestFor(booking)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verify(bookingRepository, never()).save(any(Booking.class));
    }

    @Test
    void rejectsUnknownGuestCount() {
        Booking booking = booking("20/06/2026", "23/06/2026", "active");
        booking.setAgency("bookingcom");
        booking.setNumOfGuests(99);
        when(resourceService.requireExisting("APT2")).thenReturn(new Asset("APT2", "rooms", "APT 2"));
        when(bookingAgencyService.requireExisting("bookingcom")).thenReturn(new com.leonsoft.models.BookingAgencyOption("bookingcom", "Booking.com", true, 1));
        when(guestCountOptionService.requireExistingByValue(99))
                .thenThrow(new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected guest count is not available."));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () -> bookingsService.create(booking, requestFor(booking)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        verify(bookingRepository, never()).save(any(Booking.class));
    }

    private static Booking booking(String startDate, String endDate) {
        return booking(startDate, endDate, null);
    }

    private static Booking booking(String startDate, String endDate, String status) {
        Booking booking = new Booking();
        booking.setStartDate(com.leonsoft.services.BookingsUtils.parseStoredDate(startDate));
        booking.setEndDate(com.leonsoft.services.BookingsUtils.parseStoredDate(endDate));
        booking.setGrossTotal(new java.math.BigDecimal("100.0"));
        booking.setAssetId("APT2");
        booking.setStatus(status == null ? null : com.leonsoft.models.BookingStatus.from(status));
        return booking;
    }

    private static com.leonsoft.api.BookingRequest requestFor(Booking booking) {
        java.time.format.DateTimeFormatter f = java.time.format.DateTimeFormatter.ofPattern("dd/MM/uuuu");
        String start = booking.getStartDate() == null ? "01/01/2026" : booking.getStartDate().format(f);
        String end = booking.getEndDate() == null ? "02/01/2026" : booking.getEndDate().format(f);
        return new com.leonsoft.api.BookingRequest(
                booking.getId(), booking.getName() == null ? "Guest" : booking.getName(),
                booking.getNumOfGuests() == null ? 1 : booking.getNumOfGuests(),
                booking.getAgency() == null ? "direct" : booking.getAgency(),
                booking.getAssetId() == null ? "APT2" : booking.getAssetId(),
                booking.getCustomerTypeId(), booking.getCountry(), start, end, booking.getNumOfNights(),
                booking.getGrossTotal(), booking.getDueDate() == null ? null : booking.getDueDate().format(f),
                booking.getStatus() == null ? "active" : booking.getStatus().getValue(),
                booking.getIdentification(), booking.getAfm(), booking.getEmail(), booking.getTel(),
                booking.getVoucher(), booking.getTaxRefNumber(), booking.getInvoiceNumber(),
                booking.getExtraInfo(), booking.getPlatformReservationId(),
                java.util.List.of(), java.util.List.of(), java.util.List.of());
    }

    private static Booking savedBooking(String id, String startDate, String endDate, String status) {
        Booking booking = new Booking();
        booking.setId(id);
        booking.setStartDate(com.leonsoft.services.BookingsUtils.parseStoredDate(startDate));
        booking.setEndDate(com.leonsoft.services.BookingsUtils.parseStoredDate(endDate));
        booking.setAssetId("APT2");
        booking.setStatus(status == null ? null : com.leonsoft.models.BookingStatus.from(status));
        return booking;
    }
}
