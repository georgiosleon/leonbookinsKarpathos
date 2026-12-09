package com.leonsoft.api;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record RoomUpdateRequest(
        @NotBlank @Size(max = 80) String name,
        @DecimalMin("0.0") BigDecimal rentalTaxPerNight,
        @NotNull Boolean active,
        @Size(max = 2000) String notes,
        @Min(1) Integer displayOrder,
        @Pattern(regexp = "CLEAN|DIRTY|INSPECTED") String housekeepingStatus) {
}
