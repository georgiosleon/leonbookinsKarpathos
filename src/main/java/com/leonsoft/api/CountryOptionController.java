package com.leonsoft.api;
import com.leonsoft.models.CountryOption;
import com.leonsoft.services.CountryOptionService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/v1/countries")
public class CountryOptionController {
    private final CountryOptionService service;
    public CountryOptionController(CountryOptionService service){ this.service=service; }
    @GetMapping public List<CountryOption> getAll(){ return service.getAll(); }
    @PostMapping public CountryOption create(@Valid @RequestBody CountryOptionRequest req){ return service.create(req); }
    @PutMapping("/{id}") public CountryOption update(@PathVariable String id, @Valid @RequestBody CountryOptionRequest req){ return service.update(id, req); }
    @DeleteMapping("/{id}") public void delete(@PathVariable String id){ service.delete(id); }
}
