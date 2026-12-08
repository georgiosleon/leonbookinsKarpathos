package com.leonsoft.api;

import com.leonsoft.models.BookingAgency;

public record BookingAgencyResponse(String id, String name, boolean active, Integer displayOrder) {
    public static BookingAgencyResponse from(BookingAgency agency) {
        return new BookingAgencyResponse(agency.getId(), agency.getName(), agency.isActive(), agency.getDisplayOrder());
    }
}
