package com.leonsoft.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record CategoryDefinitionRequest(
        @NotBlank @Pattern(regexp = "[A-Z0-9_]+") String id,
        @NotBlank @Pattern(regexp = "BOOKING_COST|PASSTHROUGH|EXPENSE") String kind,
        @NotBlank String label,
        String icon,
        String appliesToAssetType,
        boolean active,
        Integer displayOrder) {}
