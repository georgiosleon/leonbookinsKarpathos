package com.leonsoft.models;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "expense_categories")
@Getter
@Setter
@NoArgsConstructor
public class ExpenseCategory {
    @Id
    @Column(name = "id")
    private String id;
    @Column(name = "name", nullable = false)
    private String name;
    @Column(name = "type")
    private String type; // OWNER_EXPENSE, MAINTENANCE, UTILITY, PLATFORM_FEE, TAX, OTHER
    @Column(name = "active", nullable = false)
    private boolean active = true;
    @Column(name = "display_order")
    private Integer displayOrder;
}
