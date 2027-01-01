package com.leonsoft.services;

import com.leonsoft.models.Asset;
import com.lowagie.text.DocumentException;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.LocalDate;
import java.util.List;
import java.util.Locale;

@FunctionalInterface
public interface BookingPdfReportRenderer {
    void export(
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
            HttpServletResponse response) throws DocumentException, IOException;
}
