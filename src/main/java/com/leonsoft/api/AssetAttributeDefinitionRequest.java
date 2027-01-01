package com.leonsoft.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.util.List;

public record AssetAttributeDefinitionRequest(
        @NotBlank @Pattern(regexp = "[a-z0-9_]+") String id,
        String assetType, // null/blank = global (all asset types)
        @NotBlank String label,
        @NotBlank @Pattern(regexp = "text|select|boolean|number") String fieldType,
        boolean required,
        boolean active,
        String defaultValue,
        Integer displayOrder,
        List<OptionItem> options) {
    public record OptionItem(String id, String label, Integer displayOrder) {}
}
