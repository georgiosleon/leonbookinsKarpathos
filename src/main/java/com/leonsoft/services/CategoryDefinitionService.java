package com.leonsoft.services;

import com.leonsoft.api.CategoryDefinitionRequest;
import com.leonsoft.models.CategoryDefinition;
import com.leonsoft.repositories.CategoryDefinitionRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CategoryDefinitionService {
    private final CategoryDefinitionRepository repo;
    private final AuditService auditService;

    public CategoryDefinitionService(CategoryDefinitionRepository repo, AuditService auditService) { this.repo = repo; this.auditService = auditService; }

    public List<CategoryDefinition> getAll() { return repo.findAllByOrderByKindAscDisplayOrderAscLabelAsc(); }

    public List<CategoryDefinition> getActive() { return repo.findByActiveTrueOrderByKindAscDisplayOrderAscLabelAsc(); }

    public CategoryDefinition create(CategoryDefinitionRequest req) {
        String id = req.id().trim().toUpperCase(java.util.Locale.ROOT);
        if (repo.existsById(id)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Category already exists: " + id);
        CategoryDefinition c = new CategoryDefinition();
        c.setId(id);
        apply(c, req);
        CategoryDefinition saved = repo.save(c);
        auditService.record("CREATE", "CategoryDefinition", saved.getId(), saved.getLabel());
        return saved;
    }

    public CategoryDefinition update(String id, CategoryDefinitionRequest req) {
        CategoryDefinition c = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found."));
        apply(c, req);
        CategoryDefinition saved = repo.save(c);
        auditService.record("UPDATE", "CategoryDefinition", saved.getId(), saved.getLabel());
        return saved;
    }

    public void delete(String id) {
        CategoryDefinition c = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found."));
        repo.deleteById(id);
        auditService.record("DELETE", "CategoryDefinition", id, c.getLabel());
    }

    private void apply(CategoryDefinition c, CategoryDefinitionRequest req) {
        c.setKind(req.kind().trim());
        c.setLabel(req.label().trim());
        c.setIcon(blank(req.icon()));
        c.setAppliesToAssetType(blank(req.appliesToAssetType()));
        c.setActive(req.active());
        c.setDisplayOrder(req.displayOrder());
    }

    private static String blank(String v) { return v == null || v.isBlank() ? null : v.trim(); }
}
