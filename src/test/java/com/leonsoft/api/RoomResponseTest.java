package com.leonsoft.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.leonsoft.models.Room;
import org.junit.jupiter.api.Test;

class RoomResponseTest {

    @Test
    void fromMapsResourceFields() {
        Room resource = new Room("r1", "rooms", "APT 2");
        resource.setRentalTaxPerNight(new java.math.BigDecimal("1.50"));
        resource.setNotes("Sea view");
        resource.setDisplayOrder(3);
        resource.setHousekeepingStatus("DIRTY");
        resource.setAmaNumber("AMA-123");
        resource.setTaxProfile("INDIVIDUAL_1_2");
        resource.setClimateFeeType("APARTMENT_ROOM");
        resource.setVatApplicable(true);
        resource.setStayoverFeeApplicable(true);

        RoomResponse response = RoomResponse.from(resource);

        assertEquals("r1", response.id());
        assertEquals("rooms", response.type());
        assertEquals("APT 2", response.name());
        assertTrue(response.active());
        assertEquals(new java.math.BigDecimal("1.50"), response.rentalTaxPerNight());
        assertEquals("Sea view", response.notes());
        assertEquals(3, response.displayOrder());
        assertEquals("DIRTY", response.housekeepingStatus());
        assertEquals("AMA-123", response.amaNumber());
        assertEquals("INDIVIDUAL_1_2", response.taxProfile());
        assertEquals("APARTMENT_ROOM", response.climateFeeType());
        assertTrue(response.vatApplicable());
        assertTrue(response.stayoverFeeApplicable());
    }
}
