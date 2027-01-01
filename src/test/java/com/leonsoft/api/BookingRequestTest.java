package com.leonsoft.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import java.math.BigDecimal;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class BookingRequestTest {
    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void acceptsValidBookingRequest() {
        BookingRequest request = new BookingRequest(
              null, "Ada", 2, "agency", "room-1", null, "Greece",
              "20/06/2026", "22/06/2026", 2,
              new BigDecimal("100.00"), null, "active",
              null, null, "ada@example.com", null, null, null, null, null, "PLAT-123",
              List.of(), List.of(), List.of());

        assertTrue(validator.validate(request).isEmpty());
    }

    @Test
    void rejectsInvalidDatesAndUnsupportedStatus() {
        BookingRequest request = new BookingRequest(
              null, "Ada", 2, "agency", "room-1", null, "Greece",
              "31/02/2026", "22/06/2026", 2,
              null, null, "unknown",
              null, null, null, null, null, null, null, null, null,
              List.of(), List.of(), List.of());

        Set<ConstraintViolation<BookingRequest>> violations = validator.validate(request);

        assertTrue(violations.stream().anyMatch(violation ->
              violation.getPropertyPath().toString().equals("dateRangeValid")));
        assertTrue(violations.stream().anyMatch(violation ->
              violation.getPropertyPath().toString().equals("status")));
    }

    @Test
    void rejectsMissingRequiredFieldsInvalidEmailAndNegativeMoney() {
        BookingRequest request = new BookingRequest(
              null, " ", 0, "", "", null, "Greece",
              "20/06/2026", "22/06/2026", 2,
              new BigDecimal("-1"), null, "active",
              null, null, "not-an-email", null, null, null, null, null, null,
              List.of(), List.of(), List.of());

        Set<ConstraintViolation<BookingRequest>> violations = validator.validate(request);

        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("name")));
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("numOfGuests")));
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("agency")));
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("assetId")));
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("email")));
        assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("grossTotal")));
    }

    @Test
    void toBookingMapsContractFields() {
        BookingRequest request = new BookingRequest(
              "id-1", "Ada", 2, "agency", "room-1", "ct-genius", "Greece",
              "20/06/2026", "22/06/2026", 2,
              new BigDecimal("100.00"), "25/06/2026", "active",
              "id", "afm", "ada@example.com", "tel", "voucher", "tax", "inv", "extra", "PLAT-123",
              List.of(), List.of(), List.of());

        var booking = request.toBooking();

        assertEquals("id-1", booking.getId());
        assertEquals("room-1", booking.getAssetId());
        assertEquals("ct-genius", booking.getCustomerTypeId());
        assertEquals(java.time.LocalDate.of(2026, 6, 20), booking.getStartDate());
        assertEquals(java.time.LocalDate.of(2026, 6, 22), booking.getEndDate());
        assertEquals(new BigDecimal("100.00"), booking.getGrossTotal());
        assertEquals(com.leonsoft.models.BookingStatus.ACTIVE, booking.getStatus());
        assertEquals("PLAT-123", booking.getPlatformReservationId());
    }
}
