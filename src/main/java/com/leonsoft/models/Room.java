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
@Table(name = "rooms")
@Getter
@Setter
@NoArgsConstructor
public class Room {

    @Id
    @Column(name = "id")
    private String id;

    @Column(name = "resource_type", nullable = false)
    private String type;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "active", nullable = false)
    private boolean active;

    @Convert(converter = MoneyCentsConverter.class)
    @Column(name = "rental_tax_per_night", columnDefinition = "integer")
    private BigDecimal rentalTaxPerNight = BigDecimal.ZERO;

    @Column(name = "notes")
    private String notes;

    @Column(name = "display_order")
    private Integer displayOrder;

    @Column(name = "housekeeping_status")
    private String housekeepingStatus;

    public Room(String id, String type, String name) {
        this.id = id;
        this.type = type;
        this.name = name;
        this.active = true;
        this.housekeepingStatus = "CLEAN";
    }

    public String getHousekeepingStatus() {
        return (housekeepingStatus == null || housekeepingStatus.isBlank()) ? "CLEAN" : housekeepingStatus;
    }

    public void setHousekeepingStatus(String housekeepingStatus) {
        this.housekeepingStatus = housekeepingStatus;
    }
}
