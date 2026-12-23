package com.leonsoft.models;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.Getter; import lombok.NoArgsConstructor; import lombok.Setter;

@Entity @Table(name = "booking_costs")
@Getter @Setter @NoArgsConstructor
public class BookingCost {
    @Id @Column(name = "id")
    private String id;
    @Column(name = "booking_id", nullable = false)
    private String bookingId;
    @Column(name = "cost_date")
    private LocalDate costDate;
    @Column(name = "category")
    private String category;
    @Convert(converter = MoneyCentsConverter.class)
    @Column(name = "amount", columnDefinition = "integer")
    private BigDecimal amount = BigDecimal.ZERO;
    @Column(name = "note")
    private String note;
}
