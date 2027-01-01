package com.leonsoft.services;

import com.leonsoft.models.Asset;
import com.leonsoft.models.Booking;
import com.leonsoft.models.FinancialLine;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

/**
 * Extension point for asset-type-specific statutory reporting (e.g. Greek rooms
 * climate resilience fee / AADE STR declarations). The generic reports know
 * nothing about a particular jurisdiction; plugins contribute their own checks,
 * pass-through classification and report endpoints.
 */
public interface StatutoryReportPlugin {
    String assetType();

    String passThroughName();

    default String passThroughCategoryCode() { return null; }

    default boolean isStatutoryPassThrough(FinancialLine line) {
        String code = passThroughCategoryCode();
        if (code != null && !code.isBlank()) {
            return code.equalsIgnoreCase(line.getCategory() == null ? "" : line.getCategory().trim());
        }
        return passThroughName().equalsIgnoreCase(line.getName() == null ? "" : line.getName().trim());
    }

    /** Amount expected per night for a booking/asset combination. */
    BigDecimal expectedNightlyAmount(Asset asset, Booking booking, LocalDate night);

    /** Total from the plugin's monthly statutory report, when the period is a full calendar month. */
    BigDecimal monthlyReportTotal(YearMonth month, String assetId);

    /** Report metadata consumed by the config-driven frontend. */
    List<StatutoryReportLink> reportLinks();

    record StatutoryReportLink(String id, String label, String jsonPath, String pdfPath, String note) {}
}
