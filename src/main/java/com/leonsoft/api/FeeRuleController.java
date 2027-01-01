package com.leonsoft.api;

import com.leonsoft.services.FeeRuleService;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/fee-rules")
public class FeeRuleController {
    private final FeeRuleService service;

    public FeeRuleController(FeeRuleService service) {
        this.service = service;
    }

    @GetMapping
    List<FeeRuleResponse> getAll() { return service.getAll().stream().map(FeeRuleResponse::from).toList(); }

    @GetMapping("/suggest")
    List<FeeSuggestionResponse> suggest(
            @RequestParam String assetId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) BigDecimal grossTotal,
            @RequestParam(required = false) Integer guests,
            @RequestParam(required = false) BigDecimal netTotal) {
        return service.suggest(assetId, startDate, endDate, grossTotal, guests, netTotal);
    }

    @PostMapping
    FeeRuleResponse create(@Valid @RequestBody FeeRuleRequest req) { return FeeRuleResponse.from(service.create(req)); }

    @PutMapping("/{id}")
    FeeRuleResponse update(@PathVariable String id, @Valid @RequestBody FeeRuleRequest req) { return FeeRuleResponse.from(service.update(id, req)); }

    @DeleteMapping("/{id}")
    void delete(@PathVariable String id) { service.delete(id); }
}
