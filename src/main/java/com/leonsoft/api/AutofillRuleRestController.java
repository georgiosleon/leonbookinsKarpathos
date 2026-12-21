package com.leonsoft.api;

import com.leonsoft.models.AutofillRule;
import com.leonsoft.services.AutofillRuleService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping(path = "/api/v1/autofill-rules", produces = MediaType.APPLICATION_JSON_VALUE)
public class AutofillRuleRestController {

    private final AutofillRuleService service;

    public AutofillRuleRestController(AutofillRuleService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<AutofillRule> getAll() { return service.getAll(); }

    @GetMapping("/active")
    @PreAuthorize("hasAnyRole('ADMIN','OPERATOR')")
    public List<AutofillRule> getActive() { return service.getActive(); }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public AutofillRule create(@Valid @RequestBody AutofillRuleRequest request) { return service.create(request); }

    @PutMapping(path = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    public AutofillRule update(@PathVariable String id, @Valid @RequestBody AutofillRuleRequest request) { return service.update(id, request); }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String id) { service.delete(id); }

    @PostMapping("/restore-defaults")
    @PreAuthorize("hasRole('ADMIN')")
    public List<AutofillRule> restoreDefaults() { return service.restoreDefaults(); }
}
