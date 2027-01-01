package com.leonsoft.api;
import com.leonsoft.models.GuestCountOptionValue;
import com.leonsoft.services.GuestCountOptionService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/v1/guest-count-options")
public class GuestCountOptionController {
    private final GuestCountOptionService service;
    public GuestCountOptionController(GuestCountOptionService service) { this.service = service; }
    @GetMapping public List<GuestCountOptionValue> getAll() { return service.getAll(); }
    @PostMapping public GuestCountOptionValue create(@Valid @RequestBody GuestCountOptionRequest req) { return service.create(req); }
    @PutMapping("/{value}") public GuestCountOptionValue update(@PathVariable Integer value, @Valid @RequestBody GuestCountOptionRequest req) { return service.update(value, req); }
    @DeleteMapping("/{value}") public void delete(@PathVariable Integer value) { service.delete(value); }
}
