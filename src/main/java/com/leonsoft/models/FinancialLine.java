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
@Table(name = "financial_lines")
@Getter
@Setter
@NoArgsConstructor
public class FinancialLine {
    public static final String PAYMENT = "payment";
    public static final String COST = "cost";
    public static final String PASSTHROUGH = "passthrough";
    public static final String EXPENSE = "expense";

    @Id
    @Column(name = "id")
    private String id;

    @Column(name = "asset_id", nullable = false)
    private String assetId;

    @Column(name = "asset_type")
    private String assetType;

    @Column(name = "booking_id")
    private String bookingId;

    @Column(name = "kind", nullable = false)
    private String kind;

    @Column(name = "line_date")
    private LocalDate lineDate;

    @Convert(converter = MoneyCentsConverter.class)
    @Column(name = "amount", columnDefinition = "integer")
    private BigDecimal amount = BigDecimal.ZERO;

    @Column(name = "category")
    private String category;

    @Column(name = "name")
    private String name;

    @Column(name = "method")
    private String method;

    @Column(name = "note")
    private String note;

    @Column(name = "source_rule_id")
    private String sourceRuleId;

    public FinancialLine(String id, String kind) {
        this.id = id;
        this.kind = kind;
    }
}
