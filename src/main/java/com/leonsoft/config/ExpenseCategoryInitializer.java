package com.leonsoft.config;

import com.leonsoft.models.ExpenseCategory;
import com.leonsoft.repositories.ExpenseCategoryRepository;
import jakarta.annotation.PostConstruct;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds default expense categories only when the table is empty.
 * Existing categories are never modified.
 */
@Component
public class ExpenseCategoryInitializer {

    private static final Logger log = LoggerFactory.getLogger(ExpenseCategoryInitializer.class);

    private final ExpenseCategoryRepository repository;

    public ExpenseCategoryInitializer(ExpenseCategoryRepository repository) {
        this.repository = repository;
    }

    @PostConstruct
    @Transactional
    public void init() {
        if (repository.count() > 0) {
            return;
        }

        List<ExpenseCategory> defaults = List.of(
                category("Cleaning", "MAINTENANCE", 1),
                category("Repairs / Maintenance", "MAINTENANCE", 2),
                category("Utilities", "UTILITY", 3),
                category("Supplies", "OWNER_EXPENSE", 4),
                category("Platform fee", "PLATFORM_FEE", 5),
                category("Taxes", "TAX", 6),
                category("Other", "OTHER", 7)
        );

        repository.saveAll(defaults);
        log.info("Seeded {} default expense categories", defaults.size());
    }

    private ExpenseCategory category(String name, String type, int displayOrder) {
        ExpenseCategory category = new ExpenseCategory();
        category.setId(UUID.randomUUID().toString());
        category.setName(name);
        category.setType(type);
        category.setActive(true);
        category.setDisplayOrder(displayOrder);
        return category;
    }
}
