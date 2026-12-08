package com.leonsoft.api;

import com.leonsoft.models.GuestCountOption;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record GuestCountOptionRequest(
        @NotNull @Min(1) Integer value,
        @NotBlank @Size(max = 40) String label,
        @Min(1) Integer displayOrder) {

    public GuestCountOption toEntity(String id) {
        GuestCountOption option = new GuestCountOption(id, value, label.trim());
        option.setDisplayOrder(displayOrder);
        return option;
    }
}
