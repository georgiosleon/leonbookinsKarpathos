package com.leonsoft.api;

import com.leonsoft.models.Room;
import java.math.BigDecimal;

public record RoomResponse(
        String id,
        String type,
        String name,
        boolean active,
        BigDecimal rentalTaxPerNight,
        String notes,
        Integer displayOrder,
        String housekeepingStatus,
        String amaNumber,
        String taxProfile,
        String climateFeeType,
        boolean vatApplicable,
        boolean stayoverFeeApplicable) {

    public static RoomResponse from(Room resource) {
        return new RoomResponse(
                resource.getId(),
                resource.getType(),
                resource.getName(),
                resource.isActive(),
                resource.getRentalTaxPerNight(),
                RoomRequest.normalizeNotes(resource.getNotes()),
                resource.getDisplayOrder(),
                RoomRequest.normalizeHousekeepingStatus(resource.getHousekeepingStatus()),
                RoomRequest.normalizeNotes(resource.getAmaNumber()),
                resource.getTaxProfile(),
                resource.getClimateFeeType(),
                resource.isVatApplicable(),
                resource.isStayoverFeeApplicable());
    }
}
