package com.leonsoft.services;

import com.leonsoft.api.BookingAgencyRequest;
import com.leonsoft.models.BookingAgencyOption;
import com.leonsoft.repositories.BookingAgencyRepository;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class BookingAgencyService {
    private final BookingAgencyRepository repo;
    private final AuditService auditService;
    public BookingAgencyService(BookingAgencyRepository repo, AuditService auditService) { this.repo = repo; this.auditService = auditService; }

    public List<BookingAgencyOption> getAll() { return repo.findAllByOrderByDisplayOrderAscNameAsc(); }

    public BookingAgencyOption requireExisting(String id) {
        if (id == null || id.isBlank()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected agency does not exist.");
        return repo.findById(id.trim().toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected agency does not exist."));
    }

    public BookingAgencyOption create(BookingAgencyRequest req) {
        String id = norm(req.id());
        if (repo.existsById(id)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Agency already exists: " + id);
        BookingAgencyOption a = new BookingAgencyOption(id, req.name().trim(), blank(req.emoji()), req.active(), req.displayOrder());
        BookingAgencyOption saved = repo.save(a);
        auditService.record("CREATE", "BookingAgency", saved.getId(), saved.name());
        return saved;
    }

    public BookingAgencyOption update(String id, BookingAgencyRequest req) {
        BookingAgencyOption a = repo.findById(norm(id)).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Agency not found."));
        if (!a.getId().equals(norm(req.id()))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Agency id cannot be changed.");
        a.setName(req.name().trim()); a.setEmoji(blank(req.emoji())); a.setActive(req.active()); a.setDisplayOrder(req.displayOrder());
        BookingAgencyOption saved = repo.save(a);
        auditService.record("UPDATE", "BookingAgency", saved.getId(), saved.name());
        return saved;
    }

    public void delete(String id) {
        BookingAgencyOption a = repo.findById(norm(id)).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Agency not found."));
        repo.deleteById(a.getId());
        auditService.record("DELETE", "BookingAgency", a.getId(), a.name());
    }

    private static String norm(String v) { return v == null ? "" : v.trim().toLowerCase(Locale.ROOT); }
    private static String blank(String v) { return v == null || v.isBlank() ? null : v.trim(); }
}
