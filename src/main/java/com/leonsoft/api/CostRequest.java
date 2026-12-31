package com.leonsoft.api;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
public record CostRequest(String costDate, String category, @NotNull @DecimalMin("0.0") BigDecimal amount, String note) {}
