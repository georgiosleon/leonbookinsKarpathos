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
        String housekeepingStatus) {

    public static RoomResponse from(Room resource) {
        return new RoomResponse(
                resource.getId(),
                resource.getType(),
                resource.getName(),
                resource.isActive(),
                resource.getRentalTaxPerNight(),
                RoomRequest.normalizeNotes(resource.getNotes()),
                resource.getDisplayOrder(),
                RoomRequest.normalizeHousekeepingStatus(resource.getHousekeepingStatus()));
    }
}
