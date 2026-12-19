package com.leonsoft.repositories;

import com.leonsoft.models.Expense;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.repository.CrudRepository;

public interface ExpenseRepository extends CrudRepository<Expense, String> {
    List<Expense> findAllByOrderByExpenseDateDesc();
    List<Expense> findByExpenseDateBetweenOrderByExpenseDateDesc(LocalDate from, LocalDate to);
    boolean existsByCategoryId(String categoryId);
}
