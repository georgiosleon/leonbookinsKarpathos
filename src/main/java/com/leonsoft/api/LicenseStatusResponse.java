package com.leonsoft.api;

import java.util.List;

public record LicenseStatusResponse(
        boolean activated,
        String installId,
        CustomerResponse customer,
        String activatedAt,
        String activatedBy,
        List<String> allowedResourceTypes
) {
    public LicenseStatusResponse {
        allowedResourceTypes = allowedResourceTypes == null ? List.of() : List.copyOf(allowedResourceTypes);
    }

    @Override
    public List<String> allowedResourceTypes() {
        return List.copyOf(allowedResourceTypes);
    }
}
