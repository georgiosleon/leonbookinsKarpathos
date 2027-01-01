package com.leonsoft.models;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.Table;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "assets")
@Getter
@Setter
@NoArgsConstructor
public class Asset {
    @Id
    @Column(name = "id")
    private String id;

    @Column(name = "asset_type", nullable = false)
    private String assetType;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "active", nullable = false)
    private boolean active;

    @Column(name = "notes")
    private String notes;

    @Column(name = "display_order")
    private Integer displayOrder;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "asset_attributes", joinColumns = @JoinColumn(name = "asset_id"))
    @MapKeyColumn(name = "attr_key")
    @Column(name = "attr_value")
    private Map<String, String> attributes = new HashMap<>();

    public Asset(String id, String assetType, String name) {
        this.id = id;
        this.assetType = assetType;
        this.name = name;
        this.active = true;
        this.attributes = new HashMap<>();
        setHousekeepingStatus("CLEAN");
        setTaxProfile("INDIVIDUAL_1_2");
        setClimateFeeType("APARTMENT_ROOM");
    }

    public Map<String, String> getAttributes() {
        if (attributes == null) attributes = new HashMap<>();
        return attributes;
    }

    public String getHousekeepingStatus() {
        return normalizeHousekeeping(getAttributes().get("housekeeping_status"));
    }

    public void setHousekeepingStatus(String value) {
        getAttributes().put("housekeeping_status", normalizeHousekeeping(value));
    }

    public String getAmaNumber() {
        return getAttributes().get("ama_number");
    }

    public void setAmaNumber(String value) {
        putOptional("ama_number", value);
    }

    public String getTaxProfile() {
        String value = getAttributes().get("tax_profile");
        return (value == null || value.isBlank()) ? "INDIVIDUAL_1_2" : value;
    }

    public void setTaxProfile(String value) {
        getAttributes().put("tax_profile", (value == null || value.isBlank()) ? "INDIVIDUAL_1_2" : value.trim());
    }

    public String getClimateFeeType() {
        String value = getAttributes().get("climate_fee_type");
        return (value == null || value.isBlank()) ? "APARTMENT_ROOM" : value;
    }

    public void setClimateFeeType(String value) {
        getAttributes().put("climate_fee_type", (value == null || value.isBlank()) ? "APARTMENT_ROOM" : value.trim());
    }

    public boolean isVatApplicable() {
        return parseBool(getAttributes().get("vat_applicable"));
    }

    public void setVatApplicable(boolean value) {
        getAttributes().put("vat_applicable", Boolean.toString(value));
    }

    public boolean isStayoverFeeApplicable() {
        return parseBool(getAttributes().get("stayover_fee_applicable"));
    }

    public void setStayoverFeeApplicable(boolean value) {
        getAttributes().put("stayover_fee_applicable", Boolean.toString(value));
    }

    private static boolean parseBool(String value) {
        if (value == null) return false;
        String v = value.trim().toLowerCase(Locale.ROOT);
        return "true".equals(v) || "yes".equals(v) || "1".equals(v);
    }

    public static String normalizeHousekeeping(String status) {
        if (status == null || status.isBlank()) return "CLEAN";
        String normalized = status.trim().toUpperCase(Locale.ROOT);
        if ("INSPECTED".equals(normalized)) return "CLEAN";
        return "DIRTY".equals(normalized) ? "DIRTY" : "CLEAN";
    }

    private void putOptional(String key, String value) {
        if (value == null || value.isBlank()) getAttributes().remove(key);
        else getAttributes().put(key, value.trim());
    }
}
