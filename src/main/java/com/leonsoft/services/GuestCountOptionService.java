package com.leonsoft.services;

import com.leonsoft.api.GuestCountOptionRequest;
import com.leonsoft.models.GuestCountOptionValue;
import com.leonsoft.repositories.GuestCountOptionRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class GuestCountOptionService {
    private final GuestCountOptionRepository repo;
    private final AuditService auditService;
    public GuestCountOptionService(GuestCountOptionRepository repo, AuditService auditService) { this.repo = repo; this.auditService = auditService; }

    public List<GuestCountOptionValue> getAll() { return repo.findAllByOrderByDisplayOrderAscValueAsc(); }

    public GuestCountOptionValue requireExistingByValue(Integer value) {
        if (value == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected guest count is not available.");
        return repo.findById(value).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected guest count is not available."));
    }

    public GuestCountOptionValue create(GuestCountOptionRequest req) {
        if (repo.existsById(req.value())) throw new ResponseStatusException(HttpStatus.CONFLICT, "Guest count already exists: " + req.value());
        GuestCountOptionValue g = new GuestCountOptionValue(req.value(), req.label().trim(), blank(req.emoji()), req.active(), req.displayOrder());
        GuestCountOptionValue saved = repo.save(g);
        auditService.record("CREATE", "GuestCountOption", String.valueOf(saved.getValue()), saved.getLabel());
        return saved;
    }

    public GuestCountOptionValue update(Integer value, GuestCountOptionRequest req) {
        GuestCountOptionValue g = repo.findById(value).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Guest count not found."));
        if (!g.getValue().equals(req.value())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Guest count value cannot be changed.");
        g.setLabel(req.label().trim()); g.setEmoji(blank(req.emoji())); g.setActive(req.active()); g.setDisplayOrder(req.displayOrder());
        GuestCountOptionValue saved = repo.save(g);
        auditService.record("UPDATE", "GuestCountOption", String.valueOf(saved.getValue()), saved.getLabel());
        return saved;
    }

    public void delete(Integer value) {
        GuestCountOptionValue g = repo.findById(value).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Guest count not found."));
        repo.deleteById(g.getValue());
        auditService.record("DELETE", "GuestCountOption", String.valueOf(value), g.getLabel());
    }

    private static String blank(String v) { return v == null || v.isBlank() ? null : v.trim(); }
}
