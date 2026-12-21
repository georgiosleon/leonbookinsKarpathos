package com.leonsoft.services;

import com.leonsoft.models.Booking;
import com.leonsoft.models.Room;
import com.leonsoft.models.CustomerType;
import com.leonsoft.models.User;
import com.leonsoft.repositories.BookingRepository;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

/** Service class for booking business logic with role-based access control */
@Service
public class BookingsService {

    private static final Logger log = LoggerFactory.getLogger(BookingsService.class);
    private static final java.util.concurrent.ConcurrentHashMap<String, Object> ROOM_LOCKS = new java.util.concurrent.ConcurrentHashMap<>();

    private final BookingRepository bookingRepository;
    private final RoomService resourceService;
    private final CustomerTypeService customerTypeService;
    private final BookingAgencyService bookingAgencyService;
    private final GuestCountOptionService guestCountOptionService;
    private final BookingAvailabilityPolicy availabilityPolicy;
    private final BookingOverlapChecker overlapChecker;
    private final CurrentUserProvider currentUserProvider;
    private final ClimateFeeRateService climateFeeRateService;
    private final TransactionTemplate transactionTemplate;

    public BookingsService(
            BookingRepository bookingRepository,
            RoomService resourceService,
            CustomerTypeService customerTypeService,
            BookingAgencyService bookingAgencyService,
            GuestCountOptionService guestCountOptionService,
            BookingAvailabilityPolicy availabilityPolicy,
            BookingOverlapChecker overlapChecker,
            CurrentUserProvider currentUserProvider,
            ClimateFeeRateService climateFeeRateService,
            TransactionTemplate transactionTemplate) {
        this.bookingRepository = bookingRepository;
        this.resourceService = resourceService;
        this.customerTypeService = customerTypeService;
        this.bookingAgencyService = bookingAgencyService;
        this.guestCountOptionService = guestCountOptionService;
        this.availabilityPolicy = availabilityPolicy;
        this.overlapChecker = overlapChecker;
        this.currentUserProvider = currentUserProvider;
        this.climateFeeRateService = climateFeeRateService;
        this.transactionTemplate = transactionTemplate;
    }

    /** Admins and operators can create/update/delete any booking; guests cannot. */
    private boolean canModifyBooking() {
        User currentUser = currentUserProvider.getCurrentUser().orElse(null);
        return currentUser != null && (currentUser.isAdmin() || currentUser.isOperator());
    }

    public Booking create(Booking booking) {

        User currentUser = currentUserProvider.getCurrentUser().orElse(null);
        String username = currentUser != null ? currentUser.getUsername() : "unknown";
        String generatedId = UUID.randomUUID().toString();
        long started = System.nanoTime();

        log.info("action=booking_create status=start user={} roomId={} start={} end={}",
                username, booking.getRoomId(), booking.getStartDate(), booking.getEndDate());
        booking.setId(generatedId);

        // Assign current user as the booking owner if authenticated.
        if (currentUser != null) {
            booking.setUser(currentUser);
        }

        Booking saved = saveWithNormalizedValues(booking);
        long tookMs = (System.nanoTime() - started) / 1_000_000;
        log.info("action=booking_create status=success user={} bookingId={} roomId={} bookingStatus={} nights={} totalCharged={} durationMs={}",
                username, saved.getId(), saved.getRoomId(), saved.getStatus(), saved.getNumOfNights(), saved.getCharge(), tookMs);
        return saved;
    }

    public Booking update(Booking booking) {
        long started = System.nanoTime();
        User currentUser = currentUserProvider.getCurrentUser().orElse(null);
        String username = currentUser != null ? currentUser.getUsername() : "unknown";
        Booking existing = booking.getId() == null
                ? null
                : bookingRepository.findById(booking.getId()).orElse(null);
        if (existing == null) {
            log.warn("action=booking_update status=not_found user={} bookingId={} durationMs={}",
                    username, booking.getId(), (System.nanoTime() - started) / 1_000_000);
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found.");
        }

        if (!canModifyBooking()) {
            log.warn("action=booking_update status=forbidden user={} bookingId={}", username, booking.getId());
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have permission to update this booking.");
        }

        log.info("action=booking_update status=start user={} bookingId={} roomId={} start={} end={}",
                username, booking.getId(), booking.getRoomId(), booking.getStartDate(), booking.getEndDate());
        booking.setRequestDateTime(existing.getRequestDateTime());
        booking.setUser(existing.getUser());
        Booking saved = saveWithNormalizedValues(booking, existing);
        long tookMs = (System.nanoTime() - started) / 1_000_000;
        log.info("action=booking_update status=success user={} bookingId={} roomId={} bookingStatus={} nights={} totalCharged={} durationMs={}",
                username, saved.getId(), saved.getRoomId(), saved.getStatus(), saved.getNumOfNights(), saved.getCharge(), tookMs);
        return saved;
    }

    private Booking saveWithNormalizedValues(Booking booking) {
        return saveWithNormalizedValues(booking, null);
    }

    private Booking saveWithNormalizedValues(Booking booking, Booking existing) {
        Room resource = resourceService.requireExisting(booking.getRoomId());
        if (!resource.isActive()) {
            boolean sameExistingResource = existing != null && booking.getRoomId().equals(existing.getRoomId());
            if (!sameExistingResource) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The selected room is not available.");
            }
        }

        if (booking.getAgency() != null && !booking.getAgency().isBlank()) {
            var agency = bookingAgencyService.requireExisting(booking.getAgency());
            if (!agency.isActive()) {
                boolean sameExistingAgency = existing != null && booking.getAgency().equals(existing.getAgency());
                if (!sameExistingAgency) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The selected agency is not available.");
                }
            }
            booking.setAgency(agency.getId());
        }

        if (booking.getNumOfGuests() != null) {
            var guestCount = guestCountOptionService.requireExistingByValue(booking.getNumOfGuests());
            if (!guestCount.isActive()) {
                boolean sameExistingGuestCount = existing != null && booking.getNumOfGuests().equals(existing.getNumOfGuests());
                if (!sameExistingGuestCount) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The selected guest count is not available.");
                }
            }
            booking.setNumOfGuests(guestCount.getValue());
        }

        CustomerType customerType = null;
        if (booking.getCustomerTypeId() != null && !booking.getCustomerTypeId().isBlank()) {
            customerType = customerTypeService.requireExisting(booking.getCustomerTypeId());
            if (!customerType.isActive()) {
                boolean sameExistingCustomerType = existing != null && booking.getCustomerTypeId().equals(existing.getCustomerTypeId());
                if (!sameExistingCustomerType) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The selected customer type is not available.");
                }
            }
            booking.setCustomerTypeId(customerType.getId());
        } else {
            booking.setCustomerTypeId(null);
        }

        LocalDate stDate = booking.getStartDate();
        LocalDate edDate = booking.getEndDate();
        if (stDate == null || edDate == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid request.");
        }

        CustomerType resolvedCustomerType = customerType;
        Object roomLock = ROOM_LOCKS.computeIfAbsent(resource.getId(), key -> new Object());
        synchronized (roomLock) {
            return transactionTemplate.execute(status -> {
                if (edDate.isAfter(stDate)
                        && overlapChecker.isBookable(booking.getStatus())
                        && availabilityPolicy.preventsOverlap(resource.getType())
                        && overlapChecker.hasOverlap(booking, stDate, edDate)) {
                    String unavailableMessage = "Resource is not available for those dates.";
                    log.warn("action=booking_save status=conflict roomId={} bookingId={} start={} end={} bookingStatus={}",
                            resource.getId(), booking.getId(), stDate, edDate, booking.getStatus());
                    throw new ResponseStatusException(HttpStatus.CONFLICT, unavailableMessage);
                }

                booking.setStartDate(stDate);
                booking.setEndDate(edDate);

                booking.setNumOfNights(Math.toIntExact(ChronoUnit.DAYS.between(stDate, edDate)));
                booking.setCharge(BookingsUtils.normalizeMoney(booking.getCharge()));
                booking.setCommission(BookingsUtils.normalizeMoney(booking.getCommission()));
                booking.setReceived(BookingsUtils.normalizeMoney(booking.getReceived()));
                if (booking.getDueDate() == null && booking.getBalance() != null && booking.getBalance().compareTo(java.math.BigDecimal.ZERO) > 0) {
                    // keep null; due date is optional
                }
                java.math.BigDecimal rentalTax = climateFeeRateService.totalForStay(
                        resource.getClimateFeeType(), stDate, edDate);
                booking.setRentalTax(rentalTax);
                // Balance excludes rental tax; rental subtotal is derived separately (charge - rentalTax).
                booking.setBalance(BookingsUtils.calculateBalance(
                        booking.getCharge(), booking.getReceived(), booking.getCommission()));

                Booking saved = bookingRepository.save(booking);
                saved.setRoomName(resource.getName());
                saved.setCustomerTypeName(resolvedCustomerType != null ? resolvedCustomerType.getName() : null);
                return saved;
            });
        }
    }

    @Transactional
    public Boolean deleteObject(String bookingId) {
        long started = System.nanoTime();
        User currentUser = currentUserProvider.getCurrentUser().orElse(null);
        String username = currentUser != null ? currentUser.getUsername() : "unknown";
        log.info("action=booking_delete status=start user={} bookingId={}", username, bookingId);
        bookingRepository.findById(bookingId)
                .orElseThrow(() -> {
                    log.warn("action=booking_delete status=not_found user={} bookingId={} durationMs={}",
                            username, bookingId, (System.nanoTime() - started) / 1_000_000);
                    return new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found.");
                });

        if (!canModifyBooking()) {
            log.warn("action=booking_delete status=forbidden user={} bookingId={}", username, bookingId);
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You do not have permission to delete this booking.");
        }

        bookingRepository.deleteById(bookingId);
        log.info("action=booking_delete status=success user={} bookingId={} durationMs={}",
                username, bookingId, (System.nanoTime() - started) / 1_000_000);
        return true;
    }

    @Transactional(readOnly = true)
    public List<Booking> getAll() {
        User currentUser = currentUserProvider.getCurrentUser().orElse(null);
        if (currentUser == null) {
            return List.of();
        }
        // All authenticated roles can view all bookings; mutation permissions differ.
        List<Booking> bookings = bookingRepository.findAllByOrderByStartDateAsc();
        Map<String, String> roomNames = resourceService.namesById();
        Map<String, String> customerTypeNames = customerTypeService.namesById();
        for (Booking booking : bookings) {
            String name = roomNames.get(booking.getRoomId());
            if (name != null && !name.isBlank()) {
                booking.setRoomName(name);
            }
            if (booking.getCustomerTypeId() != null) {
                booking.setCustomerTypeName(customerTypeNames.get(booking.getCustomerTypeId()));
            }
        }
        return bookings;
    }
}
