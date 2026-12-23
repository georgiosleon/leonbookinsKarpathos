package com.leonsoft.api;

import com.leonsoft.models.Booking;
import com.leonsoft.services.BookingsUtils;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record BookingResponse(
        String id,
        String startDate,
        String endDate,
        Integer numOfNights,
        java.math.BigDecimal charge,
        java.math.BigDecimal received,
        String dueDate,
        java.math.BigDecimal commission,
        java.math.BigDecimal climateFee,
        java.math.BigDecimal balance,
        java.math.BigDecimal rentalSubTotal,
        String name,
        String agency,
        String roomId,
        String roomName,
        String customerTypeId,
        String customerTypeName,
        Integer numOfGuests,
        String country,
        String voucher,
        String identification,
        String invoiceNumber,
        String taxRefNumber,
        String email,
        String afm,
        String tel,
        String extraInfo,
        String platformReservationId,
        String status,
        LocalDateTime requestDateTime) {

    public static BookingResponse from(Booking booking) {
        return from(booking, booking.getRoomName());
    }

    public static BookingResponse from(Booking booking, String roomName) {
        String resolvedRoomName = roomName == null || roomName.isBlank() ? booking.getRoomId() : roomName;
        return new BookingResponse(
                booking.getId(),
                formatDate(booking.getStartDate()),
                formatDate(booking.getEndDate()),
                booking.getNumOfNights(),
                booking.getCharge(),
                booking.getReceived(),
                formatDate(booking.getDueDate()),
                booking.getCommission(),
                booking.getClimateFee(),
                booking.getBalance(),
                BookingsUtils.rentalSubTotal(booking.getCharge(), booking.getClimateFee()),
                booking.getName(),
                booking.getAgency(),
                booking.getRoomId(),
                resolvedRoomName,
                booking.getCustomerTypeId(),
                booking.getCustomerTypeName(),
                booking.getNumOfGuests(),
                booking.getCountry(),
                booking.getVoucher(),
                booking.getIdentification(),
                booking.getInvoiceNumber(),
                booking.getTaxRefNumber(),
                booking.getEmail(),
                booking.getAfm(),
                booking.getTel(),
                booking.getExtraInfo(),
                booking.getPlatformReservationId(),
                booking.getStatus() == null ? null : booking.getStatus().getValue(),
                booking.getRequestDateTime());
    }

    private static String formatDate(LocalDate date) {
        if (date == null) {
            return null;
        }
        return BookingsUtils.formatterEURO.format(date);
    }
}
