package com.leonsoft.api;

import com.leonsoft.models.CustomerType;

public record CustomerTypeResponse(
        String id,
        String name,
        boolean active,
        Integer displayOrder) {

    public static CustomerTypeResponse from(CustomerType ct) {
        return new CustomerTypeResponse(ct.getId(), ct.getName(), ct.isActive(), ct.getDisplayOrder());
    }
}
