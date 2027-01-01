package com.leonsoft.models;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Configurable schema for asset attributes (per asset type). Values live in asset_attributes. */
@Entity
@Table(name = "asset_attribute_definitions")
@Getter
@Setter
@NoArgsConstructor
public class AssetAttributeDefinition {
    public static final String TYPE_TEXT = "text";
    public static final String TYPE_SELECT = "select";
    public static final String TYPE_BOOLEAN = "boolean";
    public static final String TYPE_NUMBER = "number";

    @Id
    @Column(name = "id")
    private String id; // stable key, e.g. climate_fee_type

    @Column(name = "asset_type") // null = global (applies to all asset types)
    private String assetType;

    @Column(name = "label", nullable = false)
    private String label;

    @Column(name = "field_type", nullable = false)
    private String fieldType;

    @Column(name = "required", nullable = false)
    private boolean required;

    @Column(name = "active", nullable = false)
    private boolean active;

    @Column(name = "default_value")
    private String defaultValue;

    @Column(name = "display_order")
    private Integer displayOrder;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "asset_attribute_definition_options", joinColumns = @JoinColumn(name = "definition_id"))
    @OrderBy("displayOrder ASC, label ASC")
    private List<AssetAttributeOption> options = new ArrayList<>();
}
