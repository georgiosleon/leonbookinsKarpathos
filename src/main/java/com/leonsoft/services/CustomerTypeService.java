package com.leonsoft.services;

import com.leonsoft.api.CustomerTypeRequest;
import com.leonsoft.models.CustomerTypeOption;
import com.leonsoft.repositories.CustomerTypeRepository;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CustomerTypeService {
    private final CustomerTypeRepository repo;
    private final AuditService auditService;
    public CustomerTypeService(CustomerTypeRepository repo, AuditService auditService) { this.repo = repo; this.auditService = auditService; }

    public List<CustomerTypeOption> getAll() { return repo.findAllByOrderByDisplayOrderAscLabelAsc(); }

    public Map<String, String> namesById() {
        return getAll().stream().collect(Collectors.toMap(CustomerTypeOption::getId, c -> ((c.getEmoji() == null ? "" : c.getEmoji() + " ") + c.getLabel()).trim(), (a,b)->a));
    }

    public CustomerTypeOption requireExisting(String id) {
        if (id == null || id.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The selected customer type is not available.");
        return repo.findById(id.trim().toUpperCase(Locale.ROOT))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "The selected customer type is not available."));
    }

    public CustomerTypeOption create(CustomerTypeRequest req) {
        String id = norm(req.id());
        if (repo.existsById(id)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Customer type already exists: " + id);
        CustomerTypeOption c = new CustomerTypeOption(id, req.label().trim(), blank(req.emoji()), req.active(), req.displayOrder());
        CustomerTypeOption saved = repo.save(c);
        auditService.record("CREATE", "CustomerType", saved.getId(), saved.getLabel());
        return saved;
    }

    public CustomerTypeOption update(String id, CustomerTypeRequest req) {
        CustomerTypeOption c = repo.findById(norm(id)).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer type not found."));
        if (!c.getId().equals(norm(req.id()))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Customer type id cannot be changed.");
        c.setLabel(req.label().trim()); c.setEmoji(blank(req.emoji())); c.setActive(req.active()); c.setDisplayOrder(req.displayOrder());
        CustomerTypeOption saved = repo.save(c);
        auditService.record("UPDATE", "CustomerType", saved.getId(), saved.getLabel());
        return saved;
    }

    public void delete(String id) {
        CustomerTypeOption c = repo.findById(norm(id)).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer type not found."));
        repo.deleteById(c.getId());
        auditService.record("DELETE", "CustomerType", c.getId(), c.getLabel());
    }

    private static String norm(String v) { return v == null ? "" : v.trim().toUpperCase(Locale.ROOT); }
    private static String blank(String v) { return v == null || v.isBlank() ? null : v.trim(); }
}
