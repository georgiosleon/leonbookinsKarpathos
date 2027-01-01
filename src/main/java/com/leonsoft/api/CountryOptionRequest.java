package com.leonsoft.api;
import jakarta.validation.constraints.NotBlank;
public record CountryOptionRequest(@NotBlank String id, @NotBlank String label, boolean active, Integer displayOrder) {}
