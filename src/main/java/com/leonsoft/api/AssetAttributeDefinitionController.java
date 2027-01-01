package com.leonsoft.api;

import com.leonsoft.services.AssetAttributeDefinitionService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/asset-attribute-definitions")
public class AssetAttributeDefinitionController {
    private final AssetAttributeDefinitionService service;

    public AssetAttributeDefinitionController(AssetAttributeDefinitionService service) { this.service = service; }

    @GetMapping
    public List<AssetAttributeDefinitionResponse> getAll() {
        return service.getAll().stream().map(AssetAttributeDefinitionResponse::from).toList();
    }

    @PostMapping
    public AssetAttributeDefinitionResponse create(@Valid @RequestBody AssetAttributeDefinitionRequest req) {
        return AssetAttributeDefinitionResponse.from(service.create(req));
    }

    @PutMapping("/{id}")
    public AssetAttributeDefinitionResponse update(@PathVariable String id, @Valid @RequestBody AssetAttributeDefinitionRequest req) {
        return AssetAttributeDefinitionResponse.from(service.update(id, req));
    }

    @DeleteMapping("/{id}")
    public void delete(@PathVariable String id) { service.delete(id); }
}
