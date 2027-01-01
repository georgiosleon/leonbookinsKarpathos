package com.leonsoft.services;

import com.leonsoft.api.AssetRequest;
import com.leonsoft.api.AssetUpdateRequest;
import com.leonsoft.models.Asset;
import com.leonsoft.models.AssetAttributeDefinition;
import com.leonsoft.models.AssetType;
import com.leonsoft.repositories.AssetAttributeDefinitionRepository;
import com.leonsoft.repositories.AssetRepository;
import com.leonsoft.repositories.BookingRepository;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AssetService {
    private static final Logger log = LoggerFactory.getLogger(AssetService.class);

    private final AssetRepository assetRepository;
    private final BookingRepository bookingRepository;
    private final AssetAttributeDefinitionRepository attributeDefinitionRepository;
    private final AuditService auditService;

    public AssetService(AssetRepository assetRepository, BookingRepository bookingRepository,
                        AssetAttributeDefinitionRepository attributeDefinitionRepository,
                        AuditService auditService) {
        this.assetRepository = assetRepository;
        this.bookingRepository = bookingRepository;
        this.attributeDefinitionRepository = attributeDefinitionRepository;
        this.auditService = auditService;
    }

    public List<Asset> getAll() {
        return assetRepository.findAllOrderedForDisplay();
    }

    public Asset create(AssetRequest request) {
        String resolvedType = (request.type() == null || request.type().isBlank())
                ? AssetType.ROOMS : request.type().trim().toLowerCase(java.util.Locale.ROOT);
        if (!AssetType.isSupported(resolvedType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported asset type.");
        }
        String name = request.name().trim();
        if (assetRepository.existsByAssetTypeAndNameIgnoreCase(resolvedType, name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An asset with this name already exists.");
        }
        Asset asset = new Asset(UUID.randomUUID().toString(), resolvedType, name);
        asset.setNotes(AssetRequest.normalizeNotes(request.notes()));
        asset.setActive(true);
        asset.setDisplayOrder(request.displayOrder() != null ? request.displayOrder() : nextDisplayOrder(resolvedType));
        ensureDisplayOrderUnique(resolvedType, asset.getDisplayOrder(), null);
        applyAttributes(asset, request.attributes());
        long started = System.nanoTime();
        Asset saved = assetRepository.save(asset);
        log.info("action=asset_create status=success user={} assetId={} name={} type={} durationMs={}",
                BookingsUtils.currentUsername(), saved.getId(), saved.getName(), saved.getAssetType(),
                (System.nanoTime() - started) / 1_000_000);
        auditService.record("CREATE", "Asset", saved.getId(), saved.getAssetType() + ":" + saved.getName());
        return saved;
    }

    public Asset update(String id, AssetUpdateRequest request) {
        Asset asset = assetRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Asset not found."));
        String name = request.name().trim();
        if (name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Asset name is required.");
        }
        if (assetRepository.existsByAssetTypeAndNameIgnoreCaseAndIdNot(asset.getAssetType(), name, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An asset with this name already exists.");
        }
        Integer displayOrder = request.displayOrder() != null ? request.displayOrder() : asset.getDisplayOrder();
        ensureDisplayOrderUnique(asset.getAssetType(), displayOrder, id);
        asset.setName(name);
        asset.setActive(Boolean.TRUE.equals(request.active()));
        asset.setNotes(AssetRequest.normalizeNotes(request.notes()));
        asset.setDisplayOrder(displayOrder);
        applyAttributes(asset, request.attributes());
        long started = System.nanoTime();
        Asset saved = assetRepository.save(asset);
        log.info("action=asset_update status=success user={} assetId={} name={} active={} durationMs={}",
                BookingsUtils.currentUsername(), saved.getId(), saved.getName(), saved.isActive(),
                (System.nanoTime() - started) / 1_000_000);
        auditService.record("UPDATE", "Asset", saved.getId(), saved.getAssetType() + ":" + saved.getName());
        return saved;
    }

    public Asset updateHousekeeping(String id, String housekeepingStatus) {
        Asset asset = assetRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Asset not found."));
        asset.setHousekeepingStatus(housekeepingStatus);
        return assetRepository.save(asset);
    }

    public void delete(String id) {
        Asset asset = assetRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Asset not found."));
        if (bookingRepository.existsByAssetId(asset.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot delete asset because it is used by bookings. Deactivate it instead.");
        }
        long started = System.nanoTime();
        assetRepository.deleteById(asset.getId());
        log.info("action=asset_delete status=success user={} assetId={} name={} durationMs={}",
                BookingsUtils.currentUsername(), asset.getId(), asset.getName(),
                (System.nanoTime() - started) / 1_000_000);
        auditService.record("DELETE", "Asset", asset.getId(), asset.getAssetType() + ":" + asset.getName());
        return;
    }

    public Asset requireExisting(String id) {
        return assetRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "The selected asset is not available."));
    }

    public Map<String, String> namesById() {
        return assetRepository.findAllOrderedForDisplay().stream()
                .collect(Collectors.toMap(Asset::getId, Asset::getName, (a, b) -> a));
    }

    private void applyAttributes(Asset asset, Map<String, String> attributes) {
        if (attributes == null) return;
        Map<String, AssetAttributeDefinition> byId = new java.util.LinkedHashMap<>();
        for (AssetAttributeDefinition d : attributeDefinitionRepository.findByAssetTypeIsNullOrderByDisplayOrderAscLabelAsc()) byId.put(d.getId(), d);
        for (AssetAttributeDefinition d : attributeDefinitionRepository.findByAssetTypeOrderByDisplayOrderAscLabelAsc(asset.getAssetType())) byId.put(d.getId(), d);
        attributes.forEach((rawKey, rawValue) -> {
            if (rawKey == null || rawKey.isBlank()) return;
            String key = rawKey.trim();
            AssetAttributeDefinition def = byId.get(key);
            String value = normalizeAttributeValue(def, rawValue);
            if (value == null) asset.getAttributes().remove(key);
            else asset.getAttributes().put(key, value);
        });
        // Keep housekeeping normalization for rooms even when defs are missing.
        if (asset.getAttributes().containsKey("housekeeping_status")) {
            asset.setHousekeepingStatus(asset.getAttributes().get("housekeeping_status"));
        }
    }

    private String normalizeAttributeValue(AssetAttributeDefinition def, String rawValue) {
        if (rawValue == null || rawValue.isBlank()) return null;
        String value = rawValue.trim();
        if (def == null) return value;
        String type = def.getFieldType() == null ? "text" : def.getFieldType();
        if ("boolean".equals(type)) {
            String v = value.toLowerCase(Locale.ROOT);
            if ("true".equals(v) || "yes".equals(v) || "1".equals(v)) return "true";
            if ("false".equals(v) || "no".equals(v) || "0".equals(v)) return "false";
            return value;
        }
        if ("number".equals(type)) return value;
        if ("select".equals(type)) return value;
        return value;
    }

    private int nextDisplayOrder(String type) {
        int max = assetRepository.findAllOrderedForDisplay().stream()
                .filter(asset -> type.equals(asset.getAssetType()))
                .map(Asset::getDisplayOrder)
                .filter(order -> order != null)
                .mapToInt(Integer::intValue)
                .max()
                .orElse(0);
        return max + 1;
    }

    private void ensureDisplayOrderUnique(String type, Integer displayOrder, String excludeId) {
        if (displayOrder == null) return;
        boolean duplicate = assetRepository.findAllOrderedForDisplay().stream()
                .filter(asset -> type.equals(asset.getAssetType()))
                .filter(asset -> excludeId == null || !excludeId.equals(asset.getId()))
                .map(Asset::getDisplayOrder)
                .anyMatch(displayOrder::equals);
        if (duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An asset with this display order already exists.");
        }
    }
}
