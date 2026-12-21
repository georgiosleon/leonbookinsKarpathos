package com.leonsoft.services;

import com.leonsoft.api.ExpenseCategoryRequest;
import com.leonsoft.models.ExpenseCategory;
import com.leonsoft.repositories.ExpenseCategoryRepository;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ExpenseCategoryService {
    private static final Logger log = LoggerFactory.getLogger(ExpenseCategoryService.class);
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
        long started = System.nanoTime();
        ExpenseCategory saved = repo.save(c);
        log.info("action=expense_category_create status=success user={} id={} name={} durationMs={}",
                BookingsUtils.currentUsername(), saved.getId(), saved.getName(), (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public ExpenseCategory update(String id, ExpenseCategoryRequest request) {
        ExpenseCategory c = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found."));
        String name = request.name().trim();
        if (repo.existsByNameIgnoreCaseAndIdNot(name, id)) throw new ResponseStatusException(HttpStatus.CONFLICT, "Category already exists.");
        c.setName(name);
        c.setType(request.type() == null ? "OTHER" : request.type().trim());
        c.setActive(request.active() == null || request.active());
        c.setDisplayOrder(request.displayOrder());
        long started = System.nanoTime();
        ExpenseCategory saved = repo.save(c);
        log.info("action=expense_category_update status=success user={} id={} name={} active={} durationMs={}",
                BookingsUtils.currentUsername(), saved.getId(), saved.getName(), saved.isActive(), (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public void delete(String id) {
        if (!repo.existsById(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found.");
        if (expenseRepository.existsByCategoryId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot delete category because it is used by expenses. Deactivate it instead.");
        }
        long started = System.nanoTime();
        repo.deleteById(id);
        log.info("action=expense_category_delete status=success user={} id={} durationMs={}",
                BookingsUtils.currentUsername(), id, (System.nanoTime() - started) / 1_000_000);
    }
}
