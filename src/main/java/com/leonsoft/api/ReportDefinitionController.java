package com.leonsoft.api;

import com.leonsoft.models.ReportDefinition;
import com.leonsoft.services.ReportDefinitionService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/report-definitions")
public class ReportDefinitionController {
    private final ReportDefinitionService service;
    public ReportDefinitionController(ReportDefinitionService service) { this.service = service; }

    @GetMapping
    public List<ReportDefinition> getAll() { return service.getAll(); }

    @GetMapping("/enabled")
    public List<ReportDefinition> getEnabled() { return service.getEnabled(); }

    @PostMapping
    public ReportDefinition create(@Valid @RequestBody ReportDefinitionRequest req) { return service.create(req); }

    @PutMapping("/{id}")
    public ReportDefinition update(@PathVariable String id, @Valid @RequestBody ReportDefinitionRequest req) { return service.update(id, req); }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable String id) { service.delete(id); }
}
