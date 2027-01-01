package com.leonsoft.services;
import com.leonsoft.api.CountryOptionRequest;
import com.leonsoft.models.CountryOption;
import com.leonsoft.repositories.CountryOptionRepository;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
@Service
public class CountryOptionService {
    private final CountryOptionRepository repo;
    private final AuditService auditService;
    public CountryOptionService(CountryOptionRepository repo, AuditService auditService){ this.repo=repo; this.auditService=auditService; }
    public List<CountryOption> getAll(){ return repo.findAllByOrderByLabelAsc(); }
    public CountryOption create(CountryOptionRequest req){
        String id = norm(req.id());
        if (repo.existsById(id)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Country already exists: "+id);
        CountryOption c = new CountryOption(id, req.label().trim(), req.active(), req.displayOrder());
        CountryOption saved = repo.save(c); auditService.record("CREATE","CountryOption",saved.getId(),saved.getLabel()); return saved;
    }
    public CountryOption update(String id, CountryOptionRequest req){
        CountryOption c = repo.findById(norm(id)).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Country not found."));
        if (!c.getId().equals(norm(req.id()))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Country id cannot be changed.");
        c.setLabel(req.label().trim()); c.setActive(req.active()); c.setDisplayOrder(req.displayOrder());
        CountryOption saved = repo.save(c); auditService.record("UPDATE","CountryOption",saved.getId(),saved.getLabel()); return saved;
    }
    public void delete(String id){ CountryOption c = repo.findById(norm(id)).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Country not found.")); repo.deleteById(c.getId()); auditService.record("DELETE","CountryOption",c.getId(),c.getLabel()); }
    private static String norm(String v){ return v==null?"":v.trim().toUpperCase(Locale.ROOT); }
}
