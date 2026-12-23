package com.leonsoft.api;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
public record PassThroughRuleRequest(
    @NotBlank String name,
    boolean active,
    String appliesToRoomType,
    String seasonStartMmdd,
    String seasonEndMmdd,
    @NotBlank String unit,
    @NotNull @DecimalMin("0.0") BigDecimal amountPerNight,
    Integer displayOrder
) {}
