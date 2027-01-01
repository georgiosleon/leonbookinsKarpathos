package com.leonsoft.services;

import com.leonsoft.models.Booking;
import java.util.Objects;

public record BookingReportView(
        String id,
        String assetId,
        String assetName,
        java.time.LocalDate startDate,
        java.time.LocalDate endDate,
        String name,
        String email,
        String country,
        String identification,
        String afm,
        String agency,
        String customerTypeName,
        String voucher,
        String taxRefNumber,
        String invoiceNumber,
        Integer numOfGuests,
        Integer numOfNights,
        java.math.BigDecimal charge,
        java.math.BigDecimal commission,
        java.math.BigDecimal received,
        java.time.LocalDate dueDate,
        java.math.BigDecimal climateFee,
        java.math.BigDecimal balance,
        java.math.BigDecimal rentalSubTotal,
        String tel,
        String status,
        String extraInfo,
        String platformReservationId) {

    public static BookingReportView from(Booking booking, String assetName) {
        String resolvedName = (assetName != null && !assetName.isBlank())
                ? assetName
                : (booking.getAssetName() != null && !booking.getAssetName().isBlank() ? booking.getAssetName() : booking.getAssetId());
        return new BookingReportView(
                booking.getId(),
                booking.getAssetId(),
                resolvedName,
                booking.getStartDate(),
                booking.getEndDate(),
                booking.getName(),
                booking.getEmail(),
                booking.getCountry(),
                booking.getIdentification(),
                booking.getAfm(),
                booking.getAgency(),
                booking.getCustomerTypeName(),
                booking.getVoucher(),
                booking.getTaxRefNumber(),
                booking.getInvoiceNumber(),
                Objects.requireNonNullElse(booking.getNumOfGuests(), 0),
                Objects.requireNonNullElse(booking.getNumOfNights(), 0),
                booking.getGrossTotal(),
                booking.getCostsTotal(),
                booking.getReceivedTotal(),
                booking.getDueDate(),
                booking.getPassThroughTotal(),
                booking.getBalance(),
                BookingsUtils.rentalSubTotal(booking.getGrossTotal(), booking.getPassThroughTotal()),
                booking.getTel(),
                booking.getStatus() == null ? null : booking.getStatus().getValue(),
                booking.getExtraInfo(),
                booking.getPlatformReservationId());
    }
}
