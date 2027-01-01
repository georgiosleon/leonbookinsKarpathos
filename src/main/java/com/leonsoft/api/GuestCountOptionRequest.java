package com.leonsoft.api;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
public record GuestCountOptionRequest(@NotNull @Min(1) Integer value, @NotBlank String label, String emoji, boolean active, Integer displayOrder) {}
