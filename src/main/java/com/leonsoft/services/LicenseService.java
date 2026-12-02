package com.leonsoft.services;

import com.leonsoft.api.CustomerResponse;
import com.leonsoft.api.LicenseActivateRequest;
import com.leonsoft.api.LicenseStatusResponse;
import com.leonsoft.models.AppInstallation;
import com.leonsoft.models.AppLicense;
import com.leonsoft.models.Customer;
import com.leonsoft.repositories.AppInstallationRepository;
import com.leonsoft.repositories.AppLicenseRepository;
import com.leonsoft.services.licensing.LicensePayload;
import com.leonsoft.services.licensing.LicenseVerifier;
import jakarta.annotation.PostConstruct;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LicenseService {

    private final AppInstallationRepository installationRepository;
    private final AppLicenseRepository licenseRepository;
    private final CustomerService customerService;
    private final LicenseVerifier licenseVerifier;
    private final CurrentUserProvider currentUserProvider;
    private final AuditService auditService;
    private final Environment environment;
    private final boolean bypassEnabled;
    private volatile Boolean activatedCache;
    private static final String STATUS_ACTIVE = "ACTIVE";

    public LicenseService(
            AppInstallationRepository installationRepository,
            AppLicenseRepository licenseRepository,
            CustomerService customerService,
            LicenseVerifier licenseVerifier,
            CurrentUserProvider currentUserProvider,
            AuditService auditService,
            Environment environment,
            @org.springframework.beans.factory.annotation.Value("${app.license.bypass:false}") boolean bypassEnabled) {
        this.installationRepository = installationRepository;
        this.licenseRepository = licenseRepository;
        this.customerService = customerService;
        this.licenseVerifier = licenseVerifier;
        this.currentUserProvider = currentUserProvider;
        this.auditService = auditService;
        this.environment = environment;
        this.bypassEnabled = bypassEnabled;
        if (bypassEnabled) {
            org.slf4j.LoggerFactory.getLogger(LicenseService.class)
                    .warn("LICENSE BYPASS ENABLED (app.license.bypass=true). Do not use in production.");
        }
    }

    @PostConstruct
    public void validateProductionConfiguration() {
        if (bypassEnabled && Arrays.stream(environment.getActiveProfiles())
                .anyMatch("prod"::equalsIgnoreCase)) {
            throw new IllegalStateException(
                    "LICENSE BYPASS is not allowed in the prod profile. Set app.license.bypass=false.");
        }
    }

    @Transactional
    public String getOrCreateInstallId() {
        return installationRepository.findById(1)
                .map(AppInstallation::getInstallId)
                .orElseGet(() -> {
                    AppInstallation installation = new AppInstallation();
                    installation.setId(1);
                    installation.setInstallId(UUID.randomUUID().toString());
                    installation.setCreatedAt(LocalDateTime.now());
                    return installationRepository.save(installation).getInstallId();
                });
    }

    @Transactional
    public LicenseStatusResponse getStatus() {
        String installId = getOrCreateInstallId();
        if (bypassEnabled) {
            return new LicenseStatusResponse(true, installId, null, null, "BYPASS", com.leonsoft.models.BookingResourceType.all());
        }
        AppLicense license = licenseRepository.findById(1).orElse(null);
        boolean activated = license != null && STATUS_ACTIVE.equalsIgnoreCase(license.getStatus());
        CustomerResponse customer = activated && license.getCustomer() != null
                ? CustomerResponse.from(license.getCustomer())
                : null;
        List<String> allowedResourceTypes = activated ? parseAllowedResourceTypes(license.getAllowedResourceTypes()) : List.of();
        return new LicenseStatusResponse(
                activated,
                installId,
                customer,
                activated && license.getActivatedAt() != null ? license.getActivatedAt().toString() : null,
                activated ? license.getActivatedBy() : null,
                allowedResourceTypes
        );
    }

    @Transactional(readOnly = true)
    public boolean isActivated() {
        if (bypassEnabled) {
            return true;
        }
        Boolean cached = activatedCache;
        if (cached != null) {
            return cached;
        }
        boolean activated = licenseRepository.findById(1)
                .map(license -> STATUS_ACTIVE.equalsIgnoreCase(license.getStatus()))
                .orElse(false);
        activatedCache = activated;
        return activated;
    }

    @Transactional
    public LicenseStatusResponse activate(LicenseActivateRequest request) {
        String installId = getOrCreateInstallId();
        LicensePayload payload = licenseVerifier.verify(request.licenseKey(), installId);

        Customer customer = customerService.upsertFromLicense(
                payload.customerName(),
                payload.customerTelephone(),
                payload.customerEmail());

        String activatedBy = currentUserProvider.getCurrentUser()
                .map(user -> user.getUsername())
                .orElse("unknown");

        AppLicense license = licenseRepository.findById(1).orElseGet(AppLicense::new);
        license.setId(1);
        license.setInstallId(installId);
        license.setCustomer(customer);
        license.setSignedLicense(request.licenseKey().trim());
        license.setActivatedAt(LocalDateTime.now());
        license.setActivatedBy(activatedBy);
        license.setStatus(STATUS_ACTIVE);
        license.setAllowedResourceTypes(String.join(",", payload.allowedResourceTypes()));
        licenseRepository.save(license);
        activatedCache = true;
        org.slf4j.Logger logger = org.slf4j.LoggerFactory.getLogger(LicenseService.class);
        if (logger.isInfoEnabled()) {
            logger.info("License activated for installId={}, customerId={}, activatedBy={}",
                    installId, customer.getId(), activatedBy);
        }
        auditService.record("ACTIVATE", "LICENSE", installId, "customerId=" + customer.getId());

        return getStatus();
    }

    @Transactional(readOnly = true)
    public List<String> getAllowedResourceTypes() {
        if (bypassEnabled) {
            return com.leonsoft.models.BookingResourceType.all();
        }
        return licenseRepository.findById(1)
                .filter(license -> STATUS_ACTIVE.equalsIgnoreCase(license.getStatus()))
                .map(license -> parseAllowedResourceTypes(license.getAllowedResourceTypes()))
                .orElse(List.of());
    }

    public void assertResourceTypeAllowed(String resourceType) {
        if (resourceType == null || resourceType.isBlank()) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Resource type is required.");
        }
        if (!com.leonsoft.models.BookingResourceType.isSupported(resourceType)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST, "Unsupported resource type.");
        }
        if (!getAllowedResourceTypes().contains(resourceType)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN, "Resource type is not allowed by the license.");
        }
    }

    private static List<String> parseAllowedResourceTypes(String raw) {
        if (raw == null || raw.isBlank()) {
            return List.of();
        }
        return Arrays.stream(raw.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .distinct()
                .toList();
    }
}
