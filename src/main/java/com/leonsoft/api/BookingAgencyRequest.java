package com.leonsoft.api;
import jakarta.validation.constraints.NotBlank;
public record BookingAgencyRequest(@NotBlank String id, @NotBlank String name, String emoji, boolean active, Integer displayOrder) {}
