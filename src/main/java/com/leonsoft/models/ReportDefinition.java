package com.leonsoft.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "report_definitions")
@Getter
@Setter
@NoArgsConstructor
public class ReportDefinition {
    @Id
    @Column(name = "id")
    private String id;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "description")
    private String description;

    @Column(name = "kind", nullable = false)
    private String kind; // PROFIT, BOOKINGS, EXPENSES_BY_CATEGORY, STATUTORY_PLUGIN

    @Column(name = "asset_type")
    private String assetType; // null = all

    @Column(name = "enabled", nullable = false)
    private boolean enabled = true;

    @Column(name = "display_order")
    private Integer displayOrder;

    @Lob
    @Column(name = "config_json")
    private String configJson; // JSON: filters/groupBy/chart/export/pluginId etc.

    public ReportDefinition(String id, String name, String description, String kind, String assetType,
                            boolean enabled, Integer displayOrder, String configJson) {
        this.id = id; this.name = name; this.description = description; this.kind = kind;
        this.assetType = assetType; this.enabled = enabled; this.displayOrder = displayOrder; this.configJson = configJson;
    }
}
