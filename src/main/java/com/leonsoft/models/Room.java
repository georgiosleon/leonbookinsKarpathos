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

    @Column(name = "ama_number")
    private String amaNumber;

    @Column(name = "tax_profile")
    private String taxProfile; // INDIVIDUAL_1_2 | BUSINESS_3PLUS_OR_COMPANY

    @Column(name = "climate_fee_type")
    private String climateFeeType; // APARTMENT_ROOM | DETACHED_LT_80 | DETACHED_GT_80

    @Column(name = "vat_applicable", nullable = false)
    private boolean vatApplicable;

    @Column(name = "stayover_fee_applicable", nullable = false)
    private boolean stayoverFeeApplicable;

    public Room(String id, String type, String name) {
        this.id = id;
        this.type = type;
        this.name = name;
        this.active = true;
        this.housekeepingStatus = "CLEAN";
        this.taxProfile = "INDIVIDUAL_1_2";
        this.climateFeeType = "APARTMENT_ROOM";
    }

    public String getHousekeepingStatus() {
        if (housekeepingStatus == null || housekeepingStatus.isBlank()) {
            return "CLEAN";
        }
        String normalized = housekeepingStatus.trim().toUpperCase(java.util.Locale.ROOT);
        if ("INSPECTED".equals(normalized)) {
            return "CLEAN";
        }
        return "DIRTY".equals(normalized) ? "DIRTY" : "CLEAN";
    }

    public void setHousekeepingStatus(String housekeepingStatus) {
        if (housekeepingStatus == null || housekeepingStatus.isBlank()) {
            this.housekeepingStatus = "CLEAN";
            return;
        }
        String normalized = housekeepingStatus.trim().toUpperCase(java.util.Locale.ROOT);
        this.housekeepingStatus = "INSPECTED".equals(normalized) ? "CLEAN" : ("DIRTY".equals(normalized) ? "DIRTY" : "CLEAN");
    }

    public String getTaxProfile() {
        return (taxProfile == null || taxProfile.isBlank()) ? "INDIVIDUAL_1_2" : taxProfile;
    }

    public String getClimateFeeType() {
        return (climateFeeType == null || climateFeeType.isBlank()) ? "APARTMENT_ROOM" : climateFeeType;
    }
}
