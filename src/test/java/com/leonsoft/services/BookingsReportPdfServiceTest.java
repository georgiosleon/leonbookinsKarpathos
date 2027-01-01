package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.leonsoft.models.Booking;
import com.leonsoft.models.Asset;
import com.leonsoft.models.User;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.UserRepository;
import com.lowagie.text.pdf.PdfReader;
import com.lowagie.text.pdf.parser.PdfTextExtractor;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class BookingsReportPdfServiceTest {

    @Mock
    private BookingRepository bookingRepository;

    @Mock
    private AssetService resourceService;

    @Mock
    private CustomerTypeService customerTypeService;

    @Mock
    private UserRepository userRepository;

    @BeforeEach
    void setUp() {
        User admin = new User();
        admin.setId(1);
        admin.setUsername("admin");
        admin.setRole("ADMIN");
        admin.setActive(true);
        lenient().when(userRepository.findByUsername("admin")).thenReturn(Optional.of(admin));
        lenient().when(customerTypeService.namesById()).thenReturn(Map.of());
        SecurityContextHolder.getContext().setAuthentication(
              new UsernamePasswordAuthenticationToken("admin", "n/a",
                    AuthorityUtils.createAuthorityList("ROLE_ADMIN")));
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void exportsOnlyTheSelectedModeAndArrivalDateRange() throws Exception {
        Booking roomBooking = booking("APT2", "Room Guest");
        when(resourceService.getAll()).thenReturn(List.of(
              new Asset("APT2", "rooms", "APT 2")));
        when(resourceService.namesById()).thenReturn(Map.of("APT2", "APT 2"));
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(roomBooking));

        MockHttpServletResponse response = new MockHttpServletResponse();
        BookingReportService service = new BookingReportService(
              bookingRepository, resourceService, customerTypeService, new CurrentUserProvider(userRepository),
              new DefaultBookingPdfReportRenderer());

        service.exportReportToPDF(response, "01/06/2026", "30/06/2026", "rooms", "", "", "", "", Locale.UK);

        assertTrue(response.getContentType().startsWith("application/pdf"));
        assertTrue(response.getHeader("Content-Disposition").contains("booking-report-rooms-"));
        PdfReader reader = new PdfReader(response.getContentAsByteArray());
        try {
            String pageText = new PdfTextExtractor(reader).getTextFromPage(1);
            assertTrue(pageText.contains("Room Guest"));
            assertTrue(pageText.contains("APT 2"));
        } finally {
            reader.close();
        }
    }

    @Test
    void pdfExportRejectsUnsupportedResourceType() {
        BookingReportService service = new BookingReportService(
              bookingRepository, resourceService, customerTypeService, new CurrentUserProvider(userRepository),
              new DefaultBookingPdfReportRenderer());

        ResponseStatusException exception = assertThrows(
              ResponseStatusException.class,
              () -> service.exportReportToPDF(
                    new MockHttpServletResponse(),
                    "01/06/2026",
                    "30/06/2026",
                    "unknown",
                    "",
                    "",
                    "",
                    "",
                    Locale.UK));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verify(bookingRepository, never()).findAllByOrderByStartDateAsc();
    }

    @Test
    void exportsFilteredByNamePhoneOrEmail() throws Exception {
        Booking byName = booking("APT2", "Alpha Guest");
        byName.setTel("210000");
        byName.setEmail("alpha@example.com");
        Booking byPhone = booking("APT2", "Beta Guest");
        byPhone.setId("phone");
        byPhone.setTel("+30 6977 111222");
        byPhone.setEmail("beta@example.com");
        Booking byEmail = booking("APT2", "Gamma Guest");
        byEmail.setId("email");
        byEmail.setTel("");
        byEmail.setEmail("findme@test.com");

        when(resourceService.getAll()).thenReturn(List.of(new Asset("APT2", "rooms", "APT 2")));
        when(resourceService.namesById()).thenReturn(Map.of("APT2", "APT 2"));
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(byName, byPhone, byEmail));

        BookingReportService service = new BookingReportService(
              bookingRepository, resourceService, customerTypeService, new CurrentUserProvider(userRepository),
              new DefaultBookingPdfReportRenderer());

        MockHttpServletResponse byPhoneResp = new MockHttpServletResponse();
        service.exportReportToPDF(byPhoneResp, "01/06/2026", "30/06/2026", "rooms", "", "", "6977", "", Locale.UK);
        PdfReader phoneReader = new PdfReader(byPhoneResp.getContentAsByteArray());
        try {
            String phoneText = new PdfTextExtractor(phoneReader).getTextFromPage(1);
            assertTrue(phoneText.contains("Beta Guest"));
            assertTrue(!phoneText.contains("Alpha Guest"));
            assertTrue(!phoneText.contains("Gamma Guest"));
        } finally {
            phoneReader.close();
        }

        MockHttpServletResponse byEmailResp = new MockHttpServletResponse();
        service.exportReportToPDF(byEmailResp, "01/06/2026", "30/06/2026", "rooms", "", "", "FINDME@", "", Locale.UK);
        PdfReader emailReader = new PdfReader(byEmailResp.getContentAsByteArray());
        try {
            String emailText = new PdfTextExtractor(emailReader).getTextFromPage(1);
            assertTrue(emailText.contains("Gamma Guest"));
            assertTrue(!emailText.contains("Alpha Guest"));
            assertTrue(!emailText.contains("Beta Guest"));
        } finally {
            emailReader.close();
        }
    }

    @Test
    void exportsFilteredByPaymentStatus() throws Exception {
        Booking unpaid = booking("APT2", "Unpaid Guest");
        unpaid.setId("unpaid");
        unpaid.setReceivedTotal(new java.math.BigDecimal("0.00"));
        unpaid.setBalance(new java.math.BigDecimal("300.00"));

        Booking paid = booking("APT2", "Paid Guest");
        paid.setId("paid");
        paid.setReceivedTotal(new java.math.BigDecimal("300.00"));
        paid.setBalance(new java.math.BigDecimal("0.00"));

        when(resourceService.getAll()).thenReturn(List.of(new Asset("APT2", "rooms", "APT 2")));
        when(resourceService.namesById()).thenReturn(Map.of("APT2", "APT 2"));
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(unpaid, paid));

        BookingReportService service = new BookingReportService(
              bookingRepository, resourceService, customerTypeService, new CurrentUserProvider(userRepository),
              new DefaultBookingPdfReportRenderer());

        MockHttpServletResponse unpaidResp = new MockHttpServletResponse();
        service.exportReportToPDF(unpaidResp, "01/06/2026", "30/06/2026", "rooms", "", "", "", "unpaid", Locale.UK);
        PdfReader reader = new PdfReader(unpaidResp.getContentAsByteArray());
        try {
            String text = new PdfTextExtractor(reader).getTextFromPage(1);
            assertTrue(text.contains("Unpaid Guest"));
            assertTrue(!text.contains("Paid Guest"));
        } finally {
            reader.close();
        }
    }

    private static Booking booking(String assetId, String name) {
        Booking booking = new Booking();
        booking.setId(name);
        booking.setStartDate(java.time.LocalDate.parse("2026-06-12"));
        booking.setEndDate(java.time.LocalDate.parse("2026-06-15"));
        booking.setStatus(com.leonsoft.models.BookingStatus.ACTIVE);
        booking.setAssetId(assetId);
        booking.setName(name);
        booking.setAgency("abnb");
        booking.setNumOfGuests(2);
        booking.setNumOfNights(3);
        booking.setGrossTotal(new java.math.BigDecimal("300.0"));
        booking.setReceivedTotal(new java.math.BigDecimal("100.0"));
        booking.setBalance(new java.math.BigDecimal("200.0"));
        return booking;
    }
}
