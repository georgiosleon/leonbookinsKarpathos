package com.leonsoft.services;

import com.leonsoft.api.AssetAttributeDefinitionRequest;
import com.leonsoft.models.AssetAttributeDefinition;
import com.leonsoft.models.AssetAttributeOption;
import com.leonsoft.models.AssetType;
import com.leonsoft.repositories.AssetAttributeDefinitionRepository;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AssetAttributeDefinitionService {
    private final AssetAttributeDefinitionRepository repo;
    private final AuditService auditService;

    public AssetAttributeDefinitionService(AssetAttributeDefinitionRepository repo, AuditService auditService) { this.repo = repo; this.auditService = auditService; }

    public List<AssetAttributeDefinition> getAll() { return repo.findAllByOrderByAssetTypeAscDisplayOrderAscLabelAsc(); }

    public List<AssetAttributeDefinition> getByAssetType(String assetType) {
        return repo.findByAssetTypeOrderByDisplayOrderAscLabelAsc(assetType);
    }

    public AssetAttributeDefinition create(AssetAttributeDefinitionRequest req) {
        String id = normalizeId(req.id());
        if (repo.existsById(id)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Attribute definition already exists: " + id);
        AssetAttributeDefinition d = new AssetAttributeDefinition();
        d.setId(id);
        apply(d, req);
        AssetAttributeDefinition saved = repo.save(d);
        auditService.record("CREATE", "AssetAttributeDefinition", saved.getId(), saved.getAssetType() + ":" + saved.getLabel());
        return saved;
    }

    public AssetAttributeDefinition update(String id, AssetAttributeDefinitionRequest req) {
        AssetAttributeDefinition d = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Attribute definition not found."));
        String normalizedId = normalizeId(req.id());
        if (!d.getId().equals(normalizedId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Attribute definition id cannot be changed.");
        }
        apply(d, req);
        AssetAttributeDefinition saved = repo.save(d);
        auditService.record("UPDATE", "AssetAttributeDefinition", saved.getId(), saved.getAssetType() + ":" + saved.getLabel());
        return saved;
    }

    public void delete(String id) {
        AssetAttributeDefinition d = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Attribute definition not found."));
        repo.deleteById(id);
        auditService.record("DELETE", "AssetAttributeDefinition", id, d.getAssetType() + ":" + d.getLabel());
    }

    private void apply(AssetAttributeDefinition d, AssetAttributeDefinitionRequest req) {
        String assetType = blank(req.assetType());
        if (assetType != null) {
            assetType = assetType.toLowerCase(Locale.ROOT);
            if (!AssetType.isSupported(assetType)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported asset type: " + req.assetType());
            }
        }
        String fieldType = req.fieldType().trim().toLowerCase(Locale.ROOT);
        List<AssetAttributeOption> options = normalizeOptions(fieldType, req.options());
        if ("select".equals(fieldType) && options.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select attributes must have at least one option.");
        }
        d.setAssetType(assetType); // null = global
        d.setLabel(req.label().trim());
        d.setFieldType(fieldType);
        d.setRequired(req.required());
        d.setActive(req.active());
        d.setDefaultValue(blank(req.defaultValue()));
        d.setDisplayOrder(req.displayOrder());
        d.getOptions().clear();
        d.getOptions().addAll(options);
    }

    private List<AssetAttributeOption> normalizeOptions(String fieldType, List<AssetAttributeDefinitionRequest.OptionItem> raw) {
        if (!"select".equals(fieldType) && !"boolean".equals(fieldType)) return List.of();
        List<AssetAttributeDefinitionRequest.OptionItem> source = raw == null ? List.of() : raw;
        if ("boolean".equals(fieldType) && source.isEmpty()) {
            source = List.of(new AssetAttributeDefinitionRequest.OptionItem("no", "No", 1),
                    new AssetAttributeDefinitionRequest.OptionItem("yes", "Yes", 2));
        }
        List<AssetAttributeOption> out = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();
        int i = 0;
        for (AssetAttributeDefinitionRequest.OptionItem o : source) {
            if (o == null || o.id() == null || o.id().isBlank()) continue;
            String oid = o.id().trim();
            if ("boolean".equals(fieldType)) oid = oid.toLowerCase(Locale.ROOT);
            if (!seen.add(oid)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate option id: " + oid);
            String label = (o.label() == null || o.label().isBlank()) ? oid : o.label().trim();
            out.add(new AssetAttributeOption(oid, label, o.displayOrder() != null ? o.displayOrder() : ++i));
        }
        return out;
    }

    private static String normalizeId(String id) {
        String v = id == null ? "" : id.trim().toLowerCase(Locale.ROOT);
        if (v.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Attribute id is required.");
        return v;
    }

    private static String blank(String v) { return v == null || v.isBlank() ? null : v.trim(); }
}
