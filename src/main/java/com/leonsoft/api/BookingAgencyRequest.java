package com.leonsoft.api;

import com.leonsoft.models.BookingAgency;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record BookingAgencyRequest(
        @NotBlank @Size(max = 80) String name,
        @Min(1) Integer displayOrder) {

    public BookingAgency toEntity(String id) {
        BookingAgency agency = new BookingAgency(id, name.trim());
        agency.setDisplayOrder(displayOrder);
        return agency;
    }
}
