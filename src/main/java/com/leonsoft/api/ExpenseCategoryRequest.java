package com.leonsoft.api;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
public record ExpenseCategoryRequest(@NotBlank @Size(max=80) String name,
                                     @Size(max=40) @Pattern(regexp = "OWNER_EXPENSE|MAINTENANCE|UTILITY|PLATFORM_FEE|TAX|OTHER") String type,
                                     Boolean active, Integer displayOrder) {}
