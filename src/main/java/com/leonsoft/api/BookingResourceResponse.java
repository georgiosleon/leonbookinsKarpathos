package com.leonsoft.api;

import com.leonsoft.models.BookingResource;
import com.leonsoft.utils.RichTextSanitizer;
import java.math.BigDecimal;

public record BookingResourceResponse(
        String id,
        String type,
        String name,
        boolean active,
        BigDecimal rentalTaxPerNight,
        String notes) {

    public static BookingResourceResponse from(BookingResource resource) {
        return new BookingResourceResponse(
                resource.getId(),
                resource.getType(),
                resource.getName(),
                resource.isActive(),
                resource.getRentalTaxPerNight(),
                RichTextSanitizer.sanitize(resource.getNotes()));
    }
}
