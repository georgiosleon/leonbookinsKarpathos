package com.leonsoft.services;

import com.leonsoft.models.Booking;
import com.leonsoft.models.Room;
import com.leonsoft.repositories.BookingRepository;
import com.lowagie.text.DocumentException;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.text.Collator;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class BookingReportService {
    private static final Logger log = LoggerFactory.getLogger(BookingReportService.class);

    private final BookingRepository bookingRepository;
    private final RoomService resourceService;
    private final CustomerTypeService customerTypeService;
    private final CurrentUserProvider currentUserProvider;
    private final BookingPdfReportRenderer pdfReportRenderer;
    private final BookingFinancialsService financialsService;

    @org.springframework.beans.factory.annotation.Autowired
    public BookingReportService(
            BookingRepository bookingRepository,
            RoomService resourceService,
            CustomerTypeService customerTypeService,
            CurrentUserProvider currentUserProvider,
            BookingPdfReportRenderer pdfReportRenderer,
            BookingFinancialsService financialsService) {
        this.bookingRepository = bookingRepository;
        this.resourceService = resourceService;
        this.customerTypeService = customerTypeService;
        this.currentUserProvider = currentUserProvider;
        this.pdfReportRenderer = pdfReportRenderer;
        this.financialsService = financialsService;
    }

    // Used by unit tests that stub transient booking totals directly.
    public BookingReportService(
            BookingRepository bookingRepository,
            RoomService resourceService,
            CustomerTypeService customerTypeService,
            CurrentUserProvider currentUserProvider,
            BookingPdfReportRenderer pdfReportRenderer) {
        this(bookingRepository, resourceService, customerTypeService, currentUserProvider, pdfReportRenderer, null);
    }

    @Transactional(readOnly = true)
    public void exportReportToPDF(
            HttpServletResponse response,
            String fromDateEuroFmt,
            String toDateEuroFmt,
            String resourceType,
            String agencyFilter,
            String customerTypeFilter,
            String nameFilter,
            String paymentStatusFilter,
            Locale locale) throws DocumentException, IOException {
        long started = System.nanoTime();
        String username = currentUserProvider.getCurrentUser().map(u -> u.getUsername()).orElse("unknown");

        if (!com.leonsoft.models.RoomType.isSupported(resourceType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid report resource type.");
        }

        LocalDate startDate = LocalDate.parse(fromDateEuroFmt, BookingsUtils.formatterEURO);
        LocalDate endDate = LocalDate.parse(toDateEuroFmt, BookingsUtils.formatterEURO);
        if (endDate.isBefore(startDate)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid report date range.");
        }

        List<Booking> allBookings = getAllBookingsForReport();

        List<Room> resources = resourceService.getAll().stream()
                .filter(resource -> resourceType.equals(resource.getType()))
                .toList();
        Map<String, Room> resourcesById = resources.stream()
                .collect(Collectors.toMap(Room::getId, resource -> resource));

        String agency = agencyFilter == null ? "" : agencyFilter.trim();
        String customerTypeId = customerTypeFilter == null ? "" : customerTypeFilter.trim();
        String name = nameFilter == null ? "" : nameFilter.trim();
        String paymentStatus = paymentStatusFilter == null ? "" : paymentStatusFilter.trim().toLowerCase(Locale.ROOT);

        Map<String, String> namesById = resourceService.namesById();
        Map<String, String> customerTypeNames = customerTypeService.namesById();
        List<BookingReportView> bookings = allBookings.stream()
                .filter(booking -> resourcesById.containsKey(booking.getRoomId()))
                .filter(booking -> isArrivalWithinRange(booking, startDate, endDate))
                .filter(booking -> matchesAgency(booking, agency))
                .filter(booking -> matchesCustomerType(booking, customerTypeId))
                .filter(booking -> matchesName(booking, name))
                .filter(booking -> matchesPaymentStatus(booking, paymentStatus))
                .sorted(Comparator
                        .comparing(Booking::getStartDate)
                        .thenComparing(
                                booking -> Objects.toString(booking.getName(), ""),
                                Collator.getInstance(locale)))
                .peek(booking -> {
                    if (booking.getCustomerTypeId() != null) {
                        booking.setCustomerTypeName(customerTypeNames.get(booking.getCustomerTypeId()));
                    }
                })
                .map(booking -> BookingReportView.from(booking, namesById.get(booking.getRoomId())))
                .toList();

        pdfReportRenderer.export(bookings, resources, resourceType, startDate, endDate, agency, customerTypeId, name, paymentStatus, locale, response);
        log.info("action=booking_report_export status=success user={} type={} from={} to={} rows={} durationMs={}",
                username, resourceType, startDate, endDate, bookings.size(), (System.nanoTime() - started) / 1_000_000);
    }



    private List<Booking> getAllBookingsForReport() {
        List<Booking> bookings = currentUserProvider.getCurrentUser()
                .map(user -> bookingRepository.findAllByOrderByStartDateAsc())
                .orElse(List.of());
        // Derived financial totals are transient and come from the financial lines tables.
        if (financialsService != null) financialsService.loadTotals(bookings);
        return bookings;
    }

    private static boolean isArrivalWithinRange(Booking booking, LocalDate startDate, LocalDate endDate) {
        LocalDate arrival = booking.getStartDate();
        return arrival != null && !arrival.isBefore(startDate) && !arrival.isAfter(endDate);
    }

    private static boolean matchesAgency(Booking booking, String agencyFilter) {
        if (agencyFilter == null || agencyFilter.isBlank()) return true;
        String agency = booking.getAgency();
        if ("__none__".equals(agencyFilter)) return agency == null || agency.isBlank();
        return agencyFilter.equals(agency);
    }

    private static boolean matchesCustomerType(Booking booking, String customerTypeFilter) {
        if (customerTypeFilter == null || customerTypeFilter.isBlank()) return true;
        String id = booking.getCustomerTypeId();
        if ("__none__".equals(customerTypeFilter)) return id == null || id.isBlank();
        return customerTypeFilter.equals(id);
    }

    private static boolean matchesName(Booking booking, String nameFilter) {
        if (nameFilter == null || nameFilter.isBlank()) return true;
        String q = nameFilter.toLowerCase(Locale.ROOT);
        return containsIgnoreCase(booking.getName(), q)
                || containsIgnoreCase(booking.getTel(), q)
                || containsIgnoreCase(booking.getEmail(), q);
    }

    private static boolean containsIgnoreCase(String value, String queryLower) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(queryLower);
    }

    private static boolean matchesPaymentStatus(Booking booking, String paymentStatusFilter) {
        if (paymentStatusFilter == null || paymentStatusFilter.isBlank()) return true;
        java.math.BigDecimal balance = booking.getBalance() != null ? booking.getBalance() : java.math.BigDecimal.ZERO;
        java.math.BigDecimal received = booking.getReceivedTotal() != null ? booking.getReceivedTotal() : java.math.BigDecimal.ZERO;
        boolean paidInFull = balance.compareTo(java.math.BigDecimal.ZERO) <= 0;
        boolean unpaid = balance.compareTo(java.math.BigDecimal.ZERO) > 0 && received.compareTo(java.math.BigDecimal.ZERO) <= 0;
        boolean partial = balance.compareTo(java.math.BigDecimal.ZERO) > 0 && received.compareTo(java.math.BigDecimal.ZERO) > 0;
        return switch (paymentStatusFilter) {
            case "paid" -> paidInFull;
            case "unpaid" -> unpaid;
            case "partial" -> partial;
            default -> true;
        };
    }
}
