package com.leonsoft.api;

import com.leonsoft.models.Room;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record RoomRequest(
      @Size(max = 40) String type,
      @NotBlank @Size(max = 80) String name,
      @DecimalMin("0.0") BigDecimal rentalTaxPerNight,
      @Size(max = 2000) String notes,
      @Min(1) Integer displayOrder,
      @Pattern(regexp = "CLEAN|DIRTY") String housekeepingStatus,
      @Size(max = 60) String amaNumber,
      @Pattern(regexp = "INDIVIDUAL_1_2|BUSINESS_3PLUS_OR_COMPANY") String taxProfile,
      @Pattern(regexp = "APARTMENT_ROOM|DETACHED_LT_80|DETACHED_GT_80") String climateFeeType,
      Boolean vatApplicable,
      Boolean stayoverFeeApplicable) {

    public Room toResource(String id) {
        String resolvedType = (type == null || type.isBlank()) ? com.leonsoft.models.RoomType.ROOMS : type.trim();
        Room resource = new Room(id, resolvedType, name.trim());
        resource.setRentalTaxPerNight(rentalTaxPerNight == null ? BigDecimal.ZERO : rentalTaxPerNight);
        resource.setNotes(normalizeNotes(notes));
        resource.setDisplayOrder(displayOrder);
        resource.setHousekeepingStatus(normalizeHousekeepingStatus(housekeepingStatus));
        resource.setAmaNumber(normalizeNotes(amaNumber));
        resource.setTaxProfile(normalizeTaxProfile(taxProfile));
        resource.setClimateFeeType(normalizeClimateFeeType(climateFeeType));
        resource.setVatApplicable(Boolean.TRUE.equals(vatApplicable));
        resource.setStayoverFeeApplicable(Boolean.TRUE.equals(stayoverFeeApplicable));
        return resource;
    }

    public static String normalizeNotes(String notes) {
        if (notes == null || notes.isBlank()) {
            return null;
        }
        String normalized = notes.trim();
        return normalized.isEmpty() ? null : normalized;
    }

    public static String normalizeHousekeepingStatus(String status) {
        if (status == null || status.isBlank()) {
            return "CLEAN";
        }
        String normalized = status.trim().toUpperCase(java.util.Locale.ROOT);
        if ("INSPECTED".equals(normalized)) {
            return "CLEAN";
        }
        return "DIRTY".equals(normalized) ? "DIRTY" : "CLEAN";
    }

    public static String normalizeTaxProfile(String value) {
        if (value == null || value.isBlank()) return "INDIVIDUAL_1_2";
        return value.trim();
    }

    public static String normalizeClimateFeeType(String value) {
        if (value == null || value.isBlank()) return "APARTMENT_ROOM";
        return value.trim();
    }
}
