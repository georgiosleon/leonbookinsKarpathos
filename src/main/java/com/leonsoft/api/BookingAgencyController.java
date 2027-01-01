package com.leonsoft.api;
import com.leonsoft.models.BookingAgencyOption;
import com.leonsoft.services.BookingAgencyService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/v1/booking-agencies")
public class BookingAgencyController {
    private final BookingAgencyService service;
    public BookingAgencyController(BookingAgencyService service) { this.service = service; }
    @GetMapping public List<BookingAgencyOption> getAll() { return service.getAll(); }
    @PostMapping public BookingAgencyOption create(@Valid @RequestBody BookingAgencyRequest req) { return service.create(req); }
    @PutMapping("/{id}") public BookingAgencyOption update(@PathVariable String id, @Valid @RequestBody BookingAgencyRequest req) { return service.update(id, req); }
    @DeleteMapping("/{id}") public void delete(@PathVariable String id) { service.delete(id); }
}
