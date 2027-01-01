package com.leonsoft.api;
import com.leonsoft.models.CustomerTypeOption;
import com.leonsoft.services.CustomerTypeService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/v1/customer-types")
public class CustomerTypeController {
    private final CustomerTypeService service;
    public CustomerTypeController(CustomerTypeService service) { this.service = service; }
    @GetMapping public List<CustomerTypeOption> getAll() { return service.getAll(); }
    @PostMapping public CustomerTypeOption create(@Valid @RequestBody CustomerTypeRequest req) { return service.create(req); }
    @PutMapping("/{id}") public CustomerTypeOption update(@PathVariable String id, @Valid @RequestBody CustomerTypeRequest req) { return service.update(id, req); }
    @DeleteMapping("/{id}") public void delete(@PathVariable String id) { service.delete(id); }
}
