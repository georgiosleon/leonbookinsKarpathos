package com.leonsoft.api;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
public record ExpenseRequest(
    @NotBlank String propertyId,
    String bookingId,
    String categoryId,
    @NotNull LocalDate expenseDate,
    @NotNull @DecimalMin("0.0") BigDecimal amount,
    @Size(max=120) String vendor,
    @Size(max=2000) String note) {}
