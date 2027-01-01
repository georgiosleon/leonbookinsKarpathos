package com.leonsoft.api;
import jakarta.validation.constraints.NotBlank;
public record CustomerTypeRequest(@NotBlank String id, @NotBlank String label, String emoji, boolean active, Integer displayOrder) {}
