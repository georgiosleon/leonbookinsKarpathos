package com.leonsoft.services;

import com.leonsoft.api.ExpenseCategoryRequest;
import com.leonsoft.models.ExpenseCategory;
import com.leonsoft.repositories.ExpenseCategoryRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ExpenseCategoryService {
    private final ExpenseCategoryRepository repo;
    private final com.leonsoft.repositories.ExpenseRepository expenseRepository;
    public ExpenseCategoryService(ExpenseCategoryRepository repo, com.leonsoft.repositories.ExpenseRepository expenseRepository) { this.repo = repo; this.expenseRepository = expenseRepository; }

    public List<ExpenseCategory> getAll() { return repo.findAllByOrderByDisplayOrderAscNameAsc(); }

    public ExpenseCategory create(ExpenseCategoryRequest request) {
        String name = request.name().trim();
        if (repo.existsByNameIgnoreCase(name)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Category already exists.");
        ExpenseCategory c = new ExpenseCategory();
        c.setId(UUID.randomUUID().toString());
        c.setName(name);
        c.setType(request.type() == null ? "OTHER" : request.type().trim());
        c.setActive(request.active() == null || request.active());
        c.setDisplayOrder(request.displayOrder());
        return repo.save(c);
    }

    public ExpenseCategory update(String id, ExpenseCategoryRequest request) {
        ExpenseCategory c = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found."));
        String name = request.name().trim();
        if (repo.existsByNameIgnoreCaseAndIdNot(name, id)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Category already exists.");
        c.setName(name);
        c.setType(request.type() == null ? "OTHER" : request.type().trim());
        c.setActive(request.active() == null || request.active());
        c.setDisplayOrder(request.displayOrder());
        return repo.save(c);
    }

    public void delete(String id) {
        if (!repo.existsById(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found.");
        if (expenseRepository.existsByCategoryId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot delete category because it is used by expenses. Deactivate it instead.");
        }
        repo.deleteById(id);
    }
}
