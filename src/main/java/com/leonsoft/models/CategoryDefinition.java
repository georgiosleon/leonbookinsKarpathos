package com.leonsoft.models;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "category_definitions")
@Getter
@Setter
@NoArgsConstructor
public class CategoryDefinition {
    public static final String KIND_BOOKING_COST = "BOOKING_COST";
    public static final String KIND_PASSTHROUGH = "PASSTHROUGH";
    public static final String KIND_EXPENSE = "EXPENSE";

    @Id
    @Column(name = "id")
    private String id; // stable code

    @Column(name = "kind", nullable = false)
    private String kind;

    @Column(name = "label", nullable = false)
    private String label;

    @Column(name = "icon")
    private String icon;

    @Column(name = "applies_to_asset_type")
    private String appliesToAssetType; // null = global

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Column(name = "display_order")
    private Integer displayOrder;
}
