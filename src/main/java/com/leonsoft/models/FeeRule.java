package com.leonsoft.models;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "fee_rules")
@Getter
@Setter
@NoArgsConstructor
public class FeeRule {
    @Id
    @Column(name = "id")
    private String id;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "category")
    private String category;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Column(name = "applies_to_asset_type")
    private String appliesToAssetType;

    @Column(name = "applies_to_asset_id")
    private String appliesToAssetId;

    @Column(name = "applies_to_attribute_key")
    private String appliesToAttributeKey;

    @Column(name = "applies_to_attribute_value")
    private String appliesToAttributeValue;

    @Column(name = "season_start_mmdd")
    private String seasonStartMmdd;

    @Column(name = "season_end_mmdd")
    private String seasonEndMmdd;

    @Column(name = "unit", nullable = false)
    private String unit = "PER_NIGHT";

    @Column(name = "value_type", nullable = false)
    private String valueType = "FIXED"; // FIXED (money amount) or PERCENT_GROSS (amount = percent of booking gross)

    // Single numeric value: money (FIXED) or percent (PERCENT_*). DB column kept as "amount".
    @Convert(converter = MoneyCentsConverter.class)
    @Column(name = "amount", columnDefinition = "integer")
    private BigDecimal value = BigDecimal.ZERO;

    @Column(name = "display_order")
    private Integer displayOrder;

    @Column(name = "line_kind")
    private String lineKind = "PASSTHROUGH"; // PASSTHROUGH/COST/EXPENSE (suggestion target)

    @jakarta.persistence.Convert(converter = com.leonsoft.models.LocalDateIsoConverter.class)
    @Column(name = "valid_from")
    private java.time.LocalDate validFrom;

    @jakarta.persistence.Convert(converter = com.leonsoft.models.LocalDateIsoConverter.class)
    @Column(name = "valid_to")
    private java.time.LocalDate validTo;

    @Column(name = "exclusive_group")
    private String exclusiveGroup; // same group => highest priority wins

    @Column(name = "priority")
    private Integer priority;

    @Column(name = "conditions_json", length = 4000)
    private String conditionsJson; // JSON array: [{"key":"...","value":"..."}, ...] (AND)
}
