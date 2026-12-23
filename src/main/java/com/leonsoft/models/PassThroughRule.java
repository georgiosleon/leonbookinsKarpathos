package com.leonsoft.models;

import jakarta.persistence.*;
import java.math.BigDecimal;
import lombok.Getter; import lombok.NoArgsConstructor; import lombok.Setter;

@Entity @Table(name = "pass_through_rules")
@Getter @Setter @NoArgsConstructor
public class PassThroughRule {
    @Id @Column(name = "id")
    private String id;
    @Column(name = "name", nullable = false)
    private String name;
    @Column(name = "active", nullable = false)
    private boolean active = true;
    @Column(name = "applies_to_room_type")
    private String appliesToRoomType;
    @Column(name = "season_start_mmdd")
    private String seasonStartMmdd;
    @Column(name = "season_end_mmdd")
    private String seasonEndMmdd;
    @Column(name = "unit")
    private String unit = "PER_NIGHT";
    @Convert(converter = MoneyCentsConverter.class)
    @Column(name = "amount_per_night", columnDefinition = "integer")
    private BigDecimal amountPerNight = BigDecimal.ZERO;
    @Column(name = "display_order")
    private Integer displayOrder;
}
