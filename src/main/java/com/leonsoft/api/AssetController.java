package com.leonsoft.api;

import com.leonsoft.services.AssetService;
import com.leonsoft.api.AssetHousekeepingRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/assets")
public class AssetController {

    private final AssetService assetService;

    public AssetController(AssetService assetService) {
        this.assetService = assetService;
    }

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    List<AssetResponse> getAll() {
        return assetService.getAll().stream().map(AssetResponse::from).toList();
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    AssetResponse create(@Valid @RequestBody AssetRequest request) {
        return AssetResponse.from(assetService.create(request));
    }

    @PutMapping(path = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    AssetResponse update(@PathVariable String id, @Valid @RequestBody AssetUpdateRequest request) {
        return AssetResponse.from(assetService.update(id, request));
    }

    @PutMapping(path = "/{id}/housekeeping", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    AssetResponse updateHousekeeping(@PathVariable String id, @Valid @RequestBody AssetHousekeepingRequest request) {
        return AssetResponse.from(assetService.updateHousekeeping(id, request.housekeepingStatus()));
    }

    @DeleteMapping(path = "/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable String id) {
        assetService.delete(id);
    }
}
