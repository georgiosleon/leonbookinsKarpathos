package com.leonsoft.services;

import com.leonsoft.api.AutofillRuleRequest;
import com.leonsoft.models.AutofillRule;
import com.leonsoft.repositories.AutofillRuleRepository;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AutofillRuleService {
    private static final Logger log = LoggerFactory.getLogger(AutofillRuleService.class);
    private final AutofillRuleRepository repo;

    public AutofillRuleService(AutofillRuleRepository repo) {
        this.repo = repo;
    }

    public List<AutofillRule> getAll() { return repo.findAllByOrderByPriorityAscNameAsc(); }
    public List<AutofillRule> getActive() { return repo.findByEnabledTrueOrderByPriorityAscNameAsc(); }

    public AutofillRule create(AutofillRuleRequest request) {
        String name = request.name().trim();
        if (repo.existsByNameIgnoreCase(name)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Autofill rule already exists.");
        AutofillRule r = new AutofillRule();
        r.setId(UUID.randomUUID().toString());
        apply(r, request, name);
        AutofillRule saved = repo.save(r);
        log.info("action=autofill_rule_create status=success user={} id={} name={} durationMs=0", BookingsUtils.currentUsername(), saved.getId(), saved.getName());
        return saved;
    }

    public AutofillRule update(String id, AutofillRuleRequest request) {
        AutofillRule r = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Autofill rule not found."));
        String name = request.name().trim();
        if (!r.getName().equalsIgnoreCase(name) && repo.existsByNameIgnoreCase(name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Autofill rule already exists.");
        }
        apply(r, request, name);
        AutofillRule saved = repo.save(r);
        log.info("action=autofill_rule_update status=success user={} id={} name={} enabled={}", BookingsUtils.currentUsername(), saved.getId(), saved.getName(), saved.isEnabled());
        return saved;
    }

    public void delete(String id) {
        if (!repo.existsById(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Autofill rule not found.");
        repo.deleteById(id);
        log.info("action=autofill_rule_delete status=success user={} id={}", BookingsUtils.currentUsername(), id);
    }

    public List<AutofillRule> restoreDefaults() {
        for (AutofillRule def : defaultRules()) {
            AutofillRule existing = repo.findAll().stream().filter(r -> r.getName().equalsIgnoreCase(def.getName())).findFirst().orElse(null);
            if (existing == null) {
                def.setId(UUID.randomUUID().toString());
                repo.save(def);
            } else {
                // reset default rule fields, keep id
                existing.setEnabled(def.isEnabled());
                existing.setPriority(def.getPriority());
                existing.setSourceHint(def.getSourceHint());
                existing.setNamePattern(def.getNamePattern());
                existing.setCheckInPattern(def.getCheckInPattern());
                existing.setCheckOutPattern(def.getCheckOutPattern());
                existing.setGuestsPattern(def.getGuestsPattern());
                existing.setConfirmationPattern(def.getConfirmationPattern());
                existing.setTotalPattern(def.getTotalPattern());
                existing.setEmailPattern(def.getEmailPattern());
                existing.setNotes(def.getNotes());
                repo.save(existing);
            }
        }
        log.info("action=autofill_rules_restore_defaults status=success user={} count={}", BookingsUtils.currentUsername(), defaultRules().size());
        return getAll();
    }

    public void ensureDefaults() {
        if (repo.count() == 0) restoreDefaults();
    }

    private void apply(AutofillRule r, AutofillRuleRequest req, String name) {
        r.setName(name);
        r.setEnabled(req.enabled() == null || req.enabled());
        r.setPriority(req.priority() == null ? 100 : req.priority());
        r.setSourceHint(trimToNull(req.sourceHint()));
        r.setNamePattern(trimToNull(req.namePattern()));
        r.setCheckInPattern(trimToNull(req.checkInPattern()));
        r.setCheckOutPattern(trimToNull(req.checkOutPattern()));
        r.setGuestsPattern(trimToNull(req.guestsPattern()));
        r.setConfirmationPattern(trimToNull(req.confirmationPattern()));
        r.setTotalPattern(trimToNull(req.totalPattern()));
        r.setEmailPattern(trimToNull(req.emailPattern()));
        r.setNotes(trimToNull(req.notes()));
    }

    private static String trimToNull(String v) {
        if (v == null) return null;
        String t = v.trim();
        return t.isEmpty() ? null : t;
    }

    private static List<AutofillRule> defaultRules() {
        AutofillRule generic = rule("Generic English booking", 10, "Generic", true,
                "\\b(?:Guest name|Primary guest|Booked by|Reservation name)\\s*:\\s*([^\\n\\r]+)",
                "\\b(?:Check[\\s-]?in|Arrival)\\s*:\\s*(?:[A-Za-z]+,\\s*)?([A-Za-z]+\\s+\\d{1,2},\\s*\\d{4}|\\d{1,2}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{4}|\\d{4}-\\d{2}-\\d{2})",
                "\\b(?:Check[\\s-]?out|Departure)\\s*:\\s*(?:[A-Za-z]+,\\s*)?([A-Za-z]+\\s+\\d{1,2},\\s*\\d{4}|\\d{1,2}[\\/\\-.]\\d{1,2}[\\/\\-.]\\d{4}|\\d{4}-\\d{2}-\\d{2})",
                "\\b(?:Guests|Occupancy)\\s*:\\s*(\\d+)",
                "\\b(?:Confirmation code|Confirmation number|Reservation code)\\s*:\\s*([A-Z0-9.\\-]+)",
                "\\b(?:Total price|Total paid|Total reservation cost|Total\\s*\\(EUR\\)|Amount paid)\\s*:\\s*€?\\s*([0-9][0-9.,]*)",
                "\\b([A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,})\\b",
                "Default labeled English fields. First capture group is used as the value.");

        AutofillRule airbnbHost = rule("Airbnb host notification (name fallback)", 20, "Airbnb", true,
                "\\b([A-Z][A-Za-z'’\\-]+(?:\\s+[A-Z][A-Za-z'’\\-]+){0,3})\\s+booked your place\\b",
                null, null, null, null, null, null,
                "Low-confidence fallback: extracts guest first name from 'Alex booked your place...'");

        AutofillRule greeting = rule("Greeting name fallback (low confidence)", 30, "Generic", false,
                "\\bGood news,\\s*([A-Z][A-Za-z'’\\-]+(?:\\s+[A-Z][A-Za-z'’\\-]+){0,3})!",
                null, null, null, null, null, null,
                "Disabled by default. Can suggest a name from greeting; review before applying.");

        return List.of(generic, airbnbHost, greeting);
    }

    private static AutofillRule rule(String name, int priority, String sourceHint, boolean enabled,
                                     String namePattern, String checkInPattern, String checkOutPattern,
                                     String guestsPattern, String confirmationPattern, String totalPattern, String emailPattern,
                                     String notes) {
        AutofillRule r = new AutofillRule();
        r.setName(name);
        r.setPriority(priority);
        r.setSourceHint(sourceHint);
        r.setEnabled(enabled);
        r.setNamePattern(namePattern);
        r.setCheckInPattern(checkInPattern);
        r.setCheckOutPattern(checkOutPattern);
        r.setGuestsPattern(guestsPattern);
        r.setConfirmationPattern(confirmationPattern);
        r.setTotalPattern(totalPattern);
        r.setEmailPattern(emailPattern);
        r.setNotes(notes);
        return r;
    }
}
