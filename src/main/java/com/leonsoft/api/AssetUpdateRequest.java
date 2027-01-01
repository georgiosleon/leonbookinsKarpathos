package com.leonsoft.api;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Map;

public record AssetUpdateRequest(
        @NotBlank @Size(max = 80) String name,
        @NotNull Boolean active,
        @Size(max = 2000) String notes,
        @Min(1) Integer displayOrder,
        Map<String, String> attributes) {

    public AssetUpdateRequest(String name, Boolean active, String notes, Integer displayOrder) {
        this(name, active, notes, displayOrder, null);
    }
}
