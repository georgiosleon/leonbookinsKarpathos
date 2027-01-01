package com.leonsoft.api;

import com.leonsoft.services.OptionsService;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/options")
public class OptionsController {
    private final OptionsService service;

    public OptionsController(OptionsService service) {
        this.service = service;
    }

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    public OptionsService.OptionsResponse getAll() {
        return service.getAll();
    }
}
