package com.leonsoft.api;

import com.leonsoft.models.Booking;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.time.format.ResolverStyle;
import java.time.temporal.ChronoUnit;
import java.util.List;

public record BookingRequest(
      @Size(max = 40) String id,
      @NotBlank @Size(max = 120) String name,
      @NotNull @Positive Integer numOfGuests,
      @NotBlank @Size(max = 80) String agency,
      @NotBlank @Size(max = 40) String roomId,
      @Size(max = 40) String customerTypeId,
      @Size(max = 80) String country,
      @NotBlank String startDate,
      @NotBlank String endDate,
      Integer numOfNights,
      @DecimalMin("0.0") BigDecimal grossTotal,
      String dueDate,
      @NotBlank @Pattern(regexp = "active|paid|cancelled|closed") String status,
      @Size(max = 120) String identification,
      @Size(max = 40) String afm,
      @Email @Size(max = 254) String email,
      @Size(max = 40) String tel,
      @Size(max = 120) String voucher,
      @Size(max = 120) String taxRefNumber,
      @Size(max = 120) String invoiceNumber,
      @Size(max = 2000) String extraInfo,
      @Size(max = 120) String platformReservationId,
      @Valid List<BookingPaymentRequest> payments,
      @Valid List<BookingCostRequest> costs,
      @Valid List<BookingPassThroughRequest> passThroughs) {

    private static final DateTimeFormatter DATE_FORMAT =
          DateTimeFormatter.ofPattern("dd/MM/uuuu").withResolverStyle(ResolverStyle.STRICT);

    public BookingRequest {
        email = normalizeOptional(email);
        tel = normalizeOptional(tel);
        country = normalizeOptional(country);
        identification = normalizeOptional(identification);
        afm = normalizeOptional(afm);
        voucher = normalizeOptional(voucher);
        taxRefNumber = normalizeOptional(taxRefNumber);
        invoiceNumber = normalizeOptional(invoiceNumber);
        extraInfo = normalizeOptional(extraInfo);
        platformReservationId = normalizeOptional(platformReservationId);
        customerTypeId = normalizeOptional(customerTypeId);
        dueDate = normalizeOptional(dueDate);
        agency = agency == null ? null : agency.trim();
        name = name == null ? null : name.trim();
        roomId = roomId == null ? null : roomId.trim();
        payments = payments == null ? List.of() : List.copyOf(payments);
        costs = costs == null ? List.of() : List.copyOf(costs);
        passThroughs = passThroughs == null ? List.of() : List.copyOf(passThroughs);
    }

    @AssertTrue(message = "Due date must be a valid date.")
    public boolean isDueDateValid() {
        if (dueDate == null) return true;
        try {
            LocalDate.parse(dueDate, DATE_FORMAT);
            return true;
        } catch (DateTimeParseException exception) {
            return false;
        }
    }

    @AssertTrue(message = "Dates must be valid and departure must be after arrival.")
    public boolean isDateRangeValid() {
        if (startDate == null || endDate == null) {
            return false;
        }
        try {
            LocalDate start = LocalDate.parse(startDate, DATE_FORMAT);
            LocalDate end = LocalDate.parse(endDate, DATE_FORMAT);
            long nights = ChronoUnit.DAYS.between(start, end);
            return nights > 0 && nights <= Integer.MAX_VALUE;
        } catch (DateTimeParseException exception) {
            return false;
        }
    }

    public Booking toBooking() {
        Booking booking = new Booking();
        booking.setId(id);
        booking.setName(name);
        booking.setNumOfGuests(numOfGuests);
        booking.setAgency(agency);
        booking.setRoomId(roomId);
        booking.setCustomerTypeId(normalizeOptional(customerTypeId));
        booking.setCountry(country);
        booking.setStartDate(startDate == null ? null : com.leonsoft.services.BookingsUtils.parseEuroDate(startDate));
        booking.setEndDate(endDate == null ? null : com.leonsoft.services.BookingsUtils.parseEuroDate(endDate));
        booking.setNumOfNights(numOfNights);
        booking.setGrossTotal(grossTotal);
        booking.setDueDate(dueDate == null ? null : com.leonsoft.services.BookingsUtils.parseEuroDate(dueDate));
        booking.setStatus(com.leonsoft.models.BookingStatus.from(status));
        booking.setIdentification(identification);
        booking.setAfm(afm);
        booking.setEmail(email);
        booking.setTel(tel);
        booking.setVoucher(voucher);
        booking.setTaxRefNumber(taxRefNumber);
        booking.setInvoiceNumber(invoiceNumber);
        booking.setExtraInfo(extraInfo);
        booking.setPlatformReservationId(platformReservationId);
        return booking;
    }

    private static String normalizeOptional(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public static LocalDate parseDate(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return LocalDate.parse(value.trim(), DATE_FORMAT);
        } catch (DateTimeParseException e) {
            return null;
        }
    }
}
