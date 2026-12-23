package com.leonsoft.api;

import com.leonsoft.services.BookingReportService;
import com.leonsoft.services.BookingsService;
import com.leonsoft.services.ReportMessages;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.io.IOException;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/booking")
public class BookingsRestController {
    private static final String ADMIN_OR_OPERATOR = "hasAnyRole('ADMIN', 'OPERATOR')";
    private static final Logger log = LoggerFactory.getLogger(BookingsRestController.class);

    private final BookingsService bookingsService;
    private final BookingReportService bookingReportService;

    public BookingsRestController(BookingsService bookingsService, BookingReportService bookingReportService) {
        this.bookingsService = bookingsService;
        this.bookingReportService = bookingReportService;
    }

    @GetMapping("/export/pdf")
    @PreAuthorize("hasRole('ADMIN')")
    public void exportToPDF(
            HttpServletResponse response,
            @RequestParam(name = "fromDate") String fromDateEuroFmt,
            @RequestParam(name = "toDate") String toDateEuroFmt,
            @RequestParam(name = "type") String resourceType,
            @RequestParam(name = "agency", required = false, defaultValue = "") String agency,
            @RequestParam(name = "customerTypeId", required = false, defaultValue = "") String customerTypeId,
            @RequestParam(name = "name", required = false, defaultValue = "") String name,
            @RequestParam(name = "paymentStatus", required = false, defaultValue = "") String paymentStatus,
            @RequestParam(name = "lang", defaultValue = "en") String language)
            throws IOException {
        bookingReportService.exportReportToPDF(response, fromDateEuroFmt, toDateEuroFmt, resourceType, agency, customerTypeId, name, paymentStatus, ReportMessages.supportedLocale(language));
    }

    @PostMapping(value = "/save", consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize(ADMIN_OR_OPERATOR)
    BookingResponse create(@Valid @RequestBody BookingRequest request) {
        var saved = bookingsService.create(request.toBooking(), request);
        return toResponse(saved);
    }

    @PutMapping(value = "/update", consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize(ADMIN_OR_OPERATOR)
    BookingResponse update(@Valid @RequestBody BookingRequest request) {
        var saved = bookingsService.update(request.toBooking(), request);
        return toResponse(saved);
    }

    @PostMapping(value = "/delete", consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize(ADMIN_OR_OPERATOR)
    Boolean deleteObject(@Valid @RequestBody BookingDeleteRequest request) {
        if (log.isDebugEnabled()) log.debug(" Delete    {}", request.id());
        bookingsService.deleteObject(request.id());
        return Boolean.TRUE;
    }

    @GetMapping(value = "/getAll", produces = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'OPERATOR', 'GUEST')")
    List<BookingResponse> getAll() {
        return bookingsService.getAll().stream().map(this::toResponse).toList();
    }

    private BookingResponse toResponse(com.leonsoft.models.Booking booking) {
        var fin = bookingsService.financials();
        return BookingResponse.from(booking, fin.payments(booking.getId()), fin.costs(booking.getId()), fin.passThroughs(booking.getId()));
    }
}
