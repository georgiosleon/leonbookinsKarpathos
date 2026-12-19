package com.leonsoft.api;

import com.leonsoft.services.ExpenseCategoryService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/expense-categories")
public class ExpenseCategoryController {
    private final ExpenseCategoryService service;

    public ExpenseCategoryController(ExpenseCategoryService service) { this.service = service; }

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    List<ExpenseCategoryResponse> getAll() { return service.getAll().stream().map(ExpenseCategoryResponse::from).toList(); }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    ExpenseCategoryResponse create(@Valid @RequestBody ExpenseCategoryRequest request) { return ExpenseCategoryResponse.from(service.create(request)); }

    @PutMapping(path="/{id}", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    ExpenseCategoryResponse update(@PathVariable String id, @Valid @RequestBody ExpenseCategoryRequest request) { return ExpenseCategoryResponse.from(service.update(id, request)); }

    @DeleteMapping(path="/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@PathVariable String id) { service.delete(id); }
}
