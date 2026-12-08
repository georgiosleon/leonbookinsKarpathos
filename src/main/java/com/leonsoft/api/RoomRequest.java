package com.leonsoft.api;

import com.leonsoft.models.Room;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record RoomRequest(
      @Size(max = 40) String type,
      @NotBlank @Size(max = 80) String name,
      @DecimalMin("0.0") BigDecimal rentalTaxPerNight,
      @Size(max = 2000) String notes,
      @Min(1) Integer displayOrder) {

    public Room toResource(String id) {
        String resolvedType = (type == null || type.isBlank()) ? com.leonsoft.models.RoomType.ROOMS : type.trim();
        Room resource = new Room(id, resolvedType, name.trim());
        resource.setRentalTaxPerNight(rentalTaxPerNight == null ? BigDecimal.ZERO : rentalTaxPerNight);
        resource.setNotes(normalizeNotes(notes));
        resource.setDisplayOrder(displayOrder);
        return resource;
    }

    public static String normalizeNotes(String notes) {
        if (notes == null || notes.isBlank()) {
            return null;
        }
        String normalized = notes.trim();
        return normalized.isEmpty() ? null : normalized;
    }
}
