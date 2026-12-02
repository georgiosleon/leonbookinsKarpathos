package com.leonsoft.services.licensing;

import java.util.List;

public record LicensePayload(
        String product,
        String licenseId,
        String installId,
        String customerName,
        String customerTelephone,
        String customerEmail,
        String issuedAt,
        List<String> allowedResourceTypes
) {
    public LicensePayload {
        allowedResourceTypes = allowedResourceTypes == null ? List.of() : List.copyOf(allowedResourceTypes);
    }

    @Override
    public List<String> allowedResourceTypes() {
        return List.copyOf(allowedResourceTypes);
    }
}
