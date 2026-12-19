package com.leonsoft.api;
import com.leonsoft.models.ExpenseCategory;
public record ExpenseCategoryResponse(String id, String name, String type, boolean active, Integer displayOrder) {
    public static ExpenseCategoryResponse from(ExpenseCategory c) { return new ExpenseCategoryResponse(c.getId(), c.getName(), c.getType(), c.isActive(), c.getDisplayOrder()); }
}
