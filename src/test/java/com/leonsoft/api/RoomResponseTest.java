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

        RoomResponse response = RoomResponse.from(resource);

        assertEquals("r1", response.id());
        assertEquals("rooms", response.type());
        assertEquals("APT 2", response.name());
        assertTrue(response.active());
        assertEquals(new java.math.BigDecimal("1.50"), response.rentalTaxPerNight());
    }
}
