package com.leonsoft.api;

import jakarta.validation.constraints.NotBlank;

public record ReportDefinitionRequest(
        @NotBlank String id,
        @NotBlank String name,
        String description,
        @NotBlank String kind,
        String assetType,
        boolean enabled,
        Integer displayOrder,
        String configJson
) {}
