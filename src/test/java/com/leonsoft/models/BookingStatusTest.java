package com.leonsoft.models;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

class BookingStatusTest {

    @Test
    void closedBlocksAvailabilityButIsNotRevenueBookable() {
        assertTrue(BookingStatus.blocksAvailability(BookingStatus.CLOSED));
        assertFalse(BookingStatus.isBookable(BookingStatus.CLOSED));
        assertFalse(BookingStatus.isCancelled(BookingStatus.CLOSED));
        assertTrue(BookingStatus.isClosed(BookingStatus.CLOSED));
    }

    @Test
    void activeAndPaidAreBookableAndBlocking() {
        assertTrue(BookingStatus.isBookable(BookingStatus.ACTIVE));
        assertTrue(BookingStatus.isBookable(BookingStatus.PAID));
        assertTrue(BookingStatus.blocksAvailability(BookingStatus.ACTIVE));
        assertTrue(BookingStatus.blocksAvailability(BookingStatus.PAID));
    }

    @Test
    void cancelledIsNeitherBookableNorBlocking() {
        assertFalse(BookingStatus.isBookable(BookingStatus.CANCELLED));
        assertFalse(BookingStatus.blocksAvailability(BookingStatus.CANCELLED));
        assertTrue(BookingStatus.isCancelled(BookingStatus.CANCELLED));
    }

    @Test
    void parsesClosedStatus() {
        assertEquals(BookingStatus.CLOSED, BookingStatus.from("closed"));
        assertEquals(BookingStatus.CLOSED, BookingStatus.from(" CLOSED "));
    }
}
