package com.leonsoft.api;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;

public record FeeRuleRequest(
        @NotBlank String name,
        String category,
        boolean active,
        String appliesToAssetType,
        String appliesToAssetId,
        String appliesToAttributeKey,
        String appliesToAttributeValue,
        String seasonStartMmdd,
        String seasonEndMmdd,
        @NotBlank @Pattern(regexp = "PER_NIGHT|PER_DAY|FLAT|PER_GUEST|PER_GUEST_PER_NIGHT") String unit,
        @Pattern(regexp = "FIXED|PERCENT_GROSS|PERCENT_NET") String valueType,
        @NotNull @DecimalMin("0.0") BigDecimal value,
        Integer displayOrder,
        @Pattern(regexp = "PASSTHROUGH|COST|EXPENSE") String lineKind,
        java.time.LocalDate validFrom,
        java.time.LocalDate validTo,
        String exclusiveGroup,
        Integer priority,
        String conditionsJson) {
    public FeeRuleRequest {
        if (valueType == null || valueType.isBlank()) valueType = "FIXED";
        if (lineKind == null || lineKind.isBlank()) lineKind = "PASSTHROUGH";
    }
}
