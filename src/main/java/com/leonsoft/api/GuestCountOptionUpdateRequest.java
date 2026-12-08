package com.leonsoft.api;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record GuestCountOptionUpdateRequest(
        @NotNull @Min(1) Integer value,
        @NotBlank @Size(max = 40) String label,
        @NotNull Boolean active,
        @Min(1) Integer displayOrder) {
}
