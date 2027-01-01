package com.leonsoft.services;

import com.leonsoft.models.Asset;
import com.lowagie.text.DocumentException;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Component;

@Component
public class DefaultBookingPdfReportRenderer implements BookingPdfReportRenderer {

    @Override
    public void export(
            List<BookingReportView> bookings,
            List<Asset> resources,
            String resourceType,
            LocalDate startDate,
            LocalDate endDate,
            String agencyFilter,
            String customerTypeFilter,
            String nameFilter,
            String paymentStatusFilter,
            Locale locale,
            HttpServletResponse response) throws DocumentException, IOException {
        response.setContentType("application/pdf");
        response.setHeader(
                "Content-Disposition",
                "attachment; filename=booking-report-" + resourceType + "-" + LocalDate.now() + ".pdf");
        new BookingsPDFExporter(bookings, resources, resourceType, startDate, endDate, agencyFilter, customerTypeFilter, nameFilter, paymentStatusFilter, locale)
                .export(response);
    }
}
