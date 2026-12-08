package com.leonsoft.api;

import com.leonsoft.services.GuestCountOptionService;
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
@RequestMapping("/api/v1/guest-count-options")
public class GuestCountOptionController {

    private final GuestCountOptionService service;

    public GuestCountOptionController(GuestCountOptionService service) {
        this.service = service;
    }

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    List<GuestCountOptionResponse> getAll() {
        return service.getAll().stream().map(GuestCountOptionResponse::from).toList();
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    GuestCountOptionResponse create(@Valid @RequestBody GuestCountOptionRequest request) {
        return GuestCountOptionResponse.from(service.create(request));
    }

    @PutMapping(path = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    GuestCountOptionResponse update(@PathVariable String id, @Valid @RequestBody GuestCountOptionUpdateRequest request) {
        return GuestCountOptionResponse.from(service.update(id, request));
    }

    @DeleteMapping(path = "/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable String id) {
        service.delete(id);
    }
}
