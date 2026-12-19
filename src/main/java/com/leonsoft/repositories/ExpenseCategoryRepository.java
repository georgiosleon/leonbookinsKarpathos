package com.leonsoft.repositories;

import com.leonsoft.models.ExpenseCategory;
import java.util.List;
import org.springframework.data.repository.CrudRepository;

public interface ExpenseCategoryRepository extends CrudRepository<ExpenseCategory, String> {
    List<ExpenseCategory> findAllByOrderByDisplayOrderAscNameAsc();
    boolean existsByNameIgnoreCase(String name);
    boolean existsByNameIgnoreCaseAndIdNot(String name, String id);
}
