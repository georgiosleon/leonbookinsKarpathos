package com.leonsoft.models;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.ToString;

@Getter
@Setter
@ToString(exclude = "user")
@NoArgsConstructor
@Entity
@Table(name = "bookings")
public class Booking {

    private static final String INTEGER_COLUMN = "integer";

    @Id
    @Column(name = "id")
    private String id;

    @ManyToOne
    @JoinColumn(name = "user_id", nullable = true)
    private User user;

    @Column(name = "start_date")
    private java.time.LocalDate startDate;

    @Column(name = "end_date")
    private java.time.LocalDate endDate;

    @Column(name = "num_of_nights")
    private Integer numOfNights;

    @Convert(converter = MoneyCentsConverter.class)
    @Column(name = "charge", columnDefinition = INTEGER_COLUMN)
    private java.math.BigDecimal charge;

    @Convert(converter = MoneyCentsConverter.class)
    @Column(name = "received", columnDefinition = INTEGER_COLUMN)
    private java.math.BigDecimal received;

    @Column(name = "due_date")
    private java.time.LocalDate dueDate;

    @Convert(converter = MoneyCentsConverter.class)
    @Column(name = "commission", columnDefinition = INTEGER_COLUMN)
    private java.math.BigDecimal commission;

    @Convert(converter = MoneyCentsConverter.class)
    @Column(name = "climate_fee", columnDefinition = INTEGER_COLUMN)
    private java.math.BigDecimal climateFee;

    @Convert(converter = MoneyCentsConverter.class)
    @Column(name = "balance", columnDefinition = INTEGER_COLUMN)
    // Balance excludes rental tax; rental subtotal is derived as charge - climateFee.
    private java.math.BigDecimal balance;  // balance = charge - (received + commission)

    @Column(name = "name")
    private String name;

    @Column(name = "agency")
    private String agency;

    @Column(name = "room_id", nullable = false)
    private String roomId;

    @Transient
    private String roomName;

    @Column(name = "customer_type_id")
    private String customerTypeId;

    @Transient
    private String customerTypeName;

    @Column(name = "num_of_guests")
    private Integer numOfGuests;

    @Column(name = "country")
    private String country;

    @Column(name = "voucher")
    private String voucher;

    @Column(name = "identification")
    private String identification;

    @Column(name = "invoice_number")
    private String invoiceNumber;

    @Column(name = "tax_ref_number")
    private String taxRefNumber;

    @Column(name = "email")
    private String email;

    @Column(name = "afm")
    private String afm;

    @Column(name = "tel")
    private String tel;

    @Column(name = "extra_info")
    private String extraInfo;

    @Column(name = "platform_reservation_id")
    private String platformReservationId;

    @Column(name = "status", nullable = false)
    private BookingStatus status;


    @Column(name = "request_DateTime")
    private LocalDateTime   requestDateTime;

}
