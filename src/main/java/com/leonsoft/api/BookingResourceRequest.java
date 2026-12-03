package com.leonsoft.api;

import com.leonsoft.models.BookingResource;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record BookingResourceRequest(
      @Size(max = 40) String type,
      @NotBlank @Size(max = 80) String name,
      @DecimalMin("0.0") BigDecimal rentalTaxPerNight,
      @Size(max = 2000) String notes) {

    public BookingResource toResource(String id) {
        String resolvedType = (type == null || type.isBlank()) ? com.leonsoft.models.BookingResourceType.ROOMS : type.trim();
        BookingResource resource = new BookingResource(id, resolvedType, name.trim());
        resource.setRentalTaxPerNight(rentalTaxPerNight == null ? BigDecimal.ZERO : rentalTaxPerNight);
        resource.setNotes(normalizeNotes(notes));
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
