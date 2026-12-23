package com.leonsoft.models;

import jakarta.persistence.*;
import java.math.BigDecimal;
import lombok.Getter; import lombok.NoArgsConstructor; import lombok.Setter;

@Entity @Table(name = "booking_pass_throughs")
@Getter @Setter @NoArgsConstructor
public class BookingPassThrough {
    @Id @Column(name = "id")
    private String id;
    @Column(name = "booking_id", nullable = false)
    private String bookingId;
    @Column(name = "name", nullable = false)
    private String name;
    @Convert(converter = MoneyCentsConverter.class)
    @Column(name = "amount", columnDefinition = "integer")
    private BigDecimal amount = BigDecimal.ZERO;
    @Column(name = "note")
    private String note;
    @Column(name = "source_rule_id")
    private String sourceRuleId;
}
