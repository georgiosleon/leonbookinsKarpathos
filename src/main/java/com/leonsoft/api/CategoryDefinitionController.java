package com.leonsoft.api;

import com.leonsoft.services.CategoryDefinitionService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/categories")
public class CategoryDefinitionController {
    private final CategoryDefinitionService service;

    public CategoryDefinitionController(CategoryDefinitionService service) { this.service = service; }

    @GetMapping
    public List<CategoryDefinitionResponse> getAll() {
        return service.getAll().stream().map(CategoryDefinitionResponse::from).toList();
    }

    @PostMapping
    public CategoryDefinitionResponse create(@Valid @RequestBody CategoryDefinitionRequest req) {
        return CategoryDefinitionResponse.from(service.create(req));
    }

    @PutMapping("/{id}")
    public CategoryDefinitionResponse update(@PathVariable String id, @Valid @RequestBody CategoryDefinitionRequest req) {
        return CategoryDefinitionResponse.from(service.update(id, req));
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable String id) { service.delete(id); }
}
