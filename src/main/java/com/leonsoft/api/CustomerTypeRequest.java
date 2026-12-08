package com.leonsoft.api;

import com.leonsoft.models.CustomerType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CustomerTypeRequest(
        @NotBlank @Size(max = 80) String name,
        @Min(1) Integer displayOrder) {

    public CustomerType toEntity(String id) {
        CustomerType ct = new CustomerType(id, name.trim());
        ct.setDisplayOrder(displayOrder);
        return ct;
    }
}
