package com.leonsoft.api;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record BookingAgencyUpdateRequest(
        @NotBlank @Size(max = 80) String name,
        @NotNull Boolean active,
        @Min(1) Integer displayOrder) {
}
