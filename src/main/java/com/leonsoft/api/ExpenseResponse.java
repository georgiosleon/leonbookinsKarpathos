package com.leonsoft.api;

import com.leonsoft.models.FinancialLine;
import java.math.BigDecimal;
import java.time.LocalDate;

public record ExpenseResponse(String id, String assetId, String bookingId, String categoryId,
                              LocalDate expenseDate, BigDecimal amount, String vendor, String note) {
    public static ExpenseResponse from(FinancialLine line) {
        return new ExpenseResponse(line.getId(), line.getAssetId(), line.getBookingId(), line.getCategory(),
                line.getLineDate(), line.getAmount(), line.getMethod(), line.getNote());
    }
}
