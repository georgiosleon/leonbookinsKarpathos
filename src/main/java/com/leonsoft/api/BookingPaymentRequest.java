package com.leonsoft.api;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
public record BookingPaymentRequest(String paymentDate, @NotNull @DecimalMin("0.0") BigDecimal amount, String method, String note) {}
