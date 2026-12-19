package com.leonsoft.api;
import com.leonsoft.models.Expense;
import java.math.BigDecimal;
import java.time.LocalDate;
public record ExpenseResponse(String id, String propertyId, String bookingId, String categoryId, LocalDate expenseDate, BigDecimal amount, String vendor, String note) {
    public static ExpenseResponse from(Expense e) { return new ExpenseResponse(e.getId(), e.getPropertyId(), e.getBookingId(), e.getCategoryId(), e.getExpenseDate(), e.getAmount(), e.getVendor(), e.getNote()); }
}
