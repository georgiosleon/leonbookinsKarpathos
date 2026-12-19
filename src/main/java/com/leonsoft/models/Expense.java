package com.leonsoft.models;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "expenses")
@Getter
@Setter
@NoArgsConstructor
public class Expense {
    @Id
    @Column(name = "id")
    private String id;
    @Column(name = "property_id", nullable = false)
    private String propertyId;
    @Column(name = "booking_id")
    private String bookingId;
    @Column(name = "category_id")
    private String categoryId;
    @Column(name = "expense_date", nullable = false)
    private LocalDate expenseDate;
    @Convert(converter = MoneyCentsConverter.class)
    @Column(name = "amount", columnDefinition = "integer")
    private BigDecimal amount = BigDecimal.ZERO;
    @Column(name = "vendor")
    private String vendor;
    @Column(name = "note")
    private String note;
}
