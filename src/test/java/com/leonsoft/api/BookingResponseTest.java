package com.leonsoft.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import com.leonsoft.models.Booking;
import java.util.List;
import org.junit.jupiter.api.Test;

class BookingResponseTest {

    @Test
    void fromFormatsIsoDatesToEuropeanDisplayFormat() {
        Booking booking = booking();
        booking.setStartDate(java.time.LocalDate.parse("2026-06-20"));
        booking.setEndDate(java.time.LocalDate.parse("2026-06-23"));

        BookingResponse response = BookingResponse.from(booking, List.of(), List.of(), List.of());

        assertEquals("20/06/2026", response.startDate());
        assertEquals("23/06/2026", response.endDate());
    }

    @Test
    void fromHandlesNullOrBlankDatesAndMapsFields() {
        Booking booking = booking();
        booking.setStartDate(null);
        booking.setEndDate(null);

        BookingResponse response = BookingResponse.from(booking, List.of(), List.of(), List.of());

        assertNull(response.startDate());
        assertNull(response.endDate());
        assertEquals("booking-1", response.id());
        assertEquals("Ada", response.name());
        assertEquals("APT 2", response.roomName());
        assertEquals("active", response.status());
    }

    @Test
    void fromComputesNetAfterBookingCosts() {
        Booking booking = booking();
        booking.setGrossTotal(new java.math.BigDecimal("100.00"));
        booking.setPassThroughTotal(new java.math.BigDecimal("16.00"));
        booking.setCostsTotal(new java.math.BigDecimal("20.00"));

        BookingResponse response = BookingResponse.from(booking, List.of(), List.of(), List.of());

        assertEquals(new java.math.BigDecimal("64.00"), response.netAfterBookingCosts());
    }

    private static Booking booking() {
        Booking booking = new Booking();
        booking.setId("booking-1");
        booking.setName("Ada");
        booking.setAgency("Agency");
        booking.setRoomId("room-1");
        booking.setRoomName("APT 2");
        booking.setNumOfGuests(2);
        booking.setNumOfNights(3);
        booking.setGrossTotal(new java.math.BigDecimal("100.0"));
        booking.setStatus(com.leonsoft.models.BookingStatus.ACTIVE);
        return booking;
    }
}
