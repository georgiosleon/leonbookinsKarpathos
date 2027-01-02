package com.leonsoft.services;

import com.leonsoft.api.ReportDefinitionRequest;
import com.leonsoft.models.ReportDefinition;
import com.leonsoft.repositories.ReportDefinitionRepository;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ReportDefinitionService {
    private final ReportDefinitionRepository repo;
    private final AuditService auditService;

    public ReportDefinitionService(ReportDefinitionRepository repo, AuditService auditService) {
        this.repo = repo;
        this.auditService = auditService;
    }

    public List<ReportDefinition> getAll() { return repo.findAllByOrderByDisplayOrderAscNameAsc(); }
    public List<ReportDefinition> getEnabled() { return repo.findByEnabledTrueOrderByDisplayOrderAscNameAsc(); }

    public ReportDefinition create(ReportDefinitionRequest req) {
        String id = norm(req.id());
        if (repo.existsById(id)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Report definition already exists: " + id);
        ReportDefinition r = new ReportDefinition(id, req.name().trim(), blank(req.description()), normKind(req.kind()), blank(req.assetType()), req.enabled(), req.displayOrder(), blank(req.configJson()));
        validate(r);
        ReportDefinition saved = repo.save(r);
        auditService.record("CREATE", "ReportDefinition", saved.getId(), saved.getName());
        return saved;
    }

    public ReportDefinition update(String id, ReportDefinitionRequest req) {
        ReportDefinition r = repo.findById(norm(id)).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report definition not found."));
        if (!r.getId().equals(norm(req.id()))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Report definition id cannot be changed.");
        r.setName(req.name().trim());
        r.setDescription(blank(req.description()));
        r.setKind(normKind(req.kind()));
        r.setAssetType(blank(req.assetType()));
        r.setEnabled(req.enabled());
        r.setDisplayOrder(req.displayOrder());
        r.setConfigJson(blank(req.configJson()));
        validate(r);
        ReportDefinition saved = repo.save(r);
        auditService.record("UPDATE", "ReportDefinition", saved.getId(), saved.getName());
        return saved;
    }

    public void delete(String id) {
        ReportDefinition r = repo.findById(norm(id)).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report definition not found."));
        repo.deleteById(r.getId());
        auditService.record("DELETE", "ReportDefinition", r.getId(), r.getName());
    }

    private static void validate(ReportDefinition r) {
        if (!List.of("PROFIT", "BOOKINGS", "EXPENSES_BY_CATEGORY", "STATUTORY_PLUGIN", "CASH_FORECAST").contains(r.getKind())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported report kind: " + r.getKind());
        }
        if (r.getConfigJson() != null) {
            try { new tools.jackson.databind.ObjectMapper().readTree(r.getConfigJson()); }
            catch (Exception e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "configJson must be valid JSON."); }
        }
    }

    private static String norm(String v) { return v == null ? "" : v.trim().toLowerCase(Locale.ROOT).replace(' ', '-'); }
    private static String normKind(String v) { return v == null ? "" : v.trim().toUpperCase(Locale.ROOT); }
    private static String blank(String v) { return v == null || v.isBlank() ? null : v.trim(); }
}
