package com.leonsoft.models;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.Getter; import lombok.NoArgsConstructor; import lombok.Setter;

@Entity @Table(name = "booking_payments")
@Getter @Setter @NoArgsConstructor
public class BookingPayment {
    @Id @Column(name = "id")
    private String id;
    @Column(name = "booking_id", nullable = false)
    private String bookingId;
    @Column(name = "payment_date")
    private LocalDate paymentDate;
    @Convert(converter = MoneyCentsConverter.class)
    @Column(name = "amount", columnDefinition = "integer")
    private BigDecimal amount = BigDecimal.ZERO;
    @Column(name = "method")
    private String method;
    @Column(name = "note")
    private String note;
}
