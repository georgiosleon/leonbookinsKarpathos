package com.leonsoft.api;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Map;

public record AssetRequest(
        @Size(max = 40) String type,
        @NotBlank @Size(max = 80) String name,
        @Size(max = 2000) String notes,
        @Min(1) Integer displayOrder,
        Map<String, String> attributes) {

    public AssetRequest(String type, String name, String notes, Integer displayOrder) {
        this(type, name, notes, displayOrder, null);
    }

    public static String normalizeNotes(String notes) {
        if (notes == null || notes.isBlank()) return null;
        String normalized = notes.trim();
        return normalized.isEmpty() ? null : normalized;
    }
}
