package com.leonsoft.api;

import com.leonsoft.services.PassThroughRuleService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/pass-through-rules")
public class PassThroughRuleController {
    private final PassThroughRuleService service;
    public PassThroughRuleController(PassThroughRuleService service) { this.service = service; }

    @GetMapping
    List<PassThroughRuleResponse> getAll() { return service.getAll().stream().map(PassThroughRuleResponse::from).toList(); }

    @GetMapping("/suggest")
    List<PassThroughSuggestionResponse> suggest(
            @RequestParam String roomId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        return service.suggest(roomId, startDate, endDate);
    }

    @PostMapping
    PassThroughRuleResponse create(@Valid @RequestBody PassThroughRuleRequest req) { return PassThroughRuleResponse.from(service.create(req)); }

    @PutMapping("/{id}")
    PassThroughRuleResponse update(@PathVariable String id, @Valid @RequestBody PassThroughRuleRequest req) { return PassThroughRuleResponse.from(service.update(id, req)); }

    @DeleteMapping("/{id}")
    void delete(@PathVariable String id) { service.delete(id); }
}
