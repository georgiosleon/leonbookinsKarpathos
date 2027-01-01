package com.leonsoft.api;

import com.leonsoft.models.Booking;
import com.leonsoft.models.FinancialLine;
import com.leonsoft.services.FinancialLedgerService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

public record BookingResponse(
        String id,
        String name,
        Integer numOfGuests,
        String agency,
        String assetId,
        String assetType,
        String assetName,
        String customerTypeId,
        String customerTypeName,
        String country,
        String startDate,
        String endDate,
        Integer numOfNights,
        BigDecimal grossTotal,
        String dueDate,
        BigDecimal receivedTotal,
        BigDecimal costsTotal,
        BigDecimal passThroughTotal,
        BigDecimal balance,
        BigDecimal netAfterBookingCosts,
        String status,
        String identification,
        String afm,
        String email,
        String tel,
        String voucher,
        String taxRefNumber,
        String invoiceNumber,
        String extraInfo,
        String platformReservationId,
        List<PaymentLine> payments,
        List<CostLine> costs,
        List<PassThroughLine> passThroughs) {

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd/MM/uuuu");

    public record PaymentLine(String id, String paymentDate, BigDecimal amount, String method, String note) {}
    public record CostLine(String id, String costDate, String category, BigDecimal amount, String note) {}
    public record PassThroughLine(String id, String name, BigDecimal amount, String note, String sourceRuleId, String category) {}

    public static BookingResponse from(Booking booking, List<FinancialLine> lines) {
        return new BookingResponse(
                booking.getId(),
                booking.getName(),
                booking.getNumOfGuests(),
                booking.getAgency(),
                booking.getAssetId(),
                booking.getAssetType(),
                booking.getAssetName(),
                booking.getCustomerTypeId(),
                booking.getCustomerTypeName(),
                booking.getCountry(),
                formatDate(booking.getStartDate()),
                formatDate(booking.getEndDate()),
                booking.getNumOfNights(),
                booking.getGrossTotal(),
                formatDate(booking.getDueDate()),
                booking.getReceivedTotal(),
                booking.getCostsTotal(),
                booking.getPassThroughTotal(),
                booking.getBalance(),
                com.leonsoft.services.BookingsUtils.normalizeMoney(
                        (booking.getGrossTotal() == null ? BigDecimal.ZERO : booking.getGrossTotal())
                                .subtract(booking.getPassThroughTotal() == null ? BigDecimal.ZERO : booking.getPassThroughTotal())
                                .subtract(booking.getCostsTotal() == null ? BigDecimal.ZERO : booking.getCostsTotal())),
                booking.getStatus() == null ? null : booking.getStatus().getValue(),
                booking.getIdentification(),
                booking.getAfm(),
                booking.getEmail(),
                booking.getTel(),
                booking.getVoucher(),
                booking.getTaxRefNumber(),
                booking.getInvoiceNumber(),
                booking.getExtraInfo(),
                booking.getPlatformReservationId(),
                FinancialLedgerService.byKind(lines, FinancialLine.PAYMENT).stream()
                        .map(p -> new PaymentLine(p.getId(), formatDate(p.getLineDate()), p.getAmount(), p.getMethod(), p.getNote())).toList(),
                FinancialLedgerService.byKind(lines, FinancialLine.COST).stream()
                        .map(c -> new CostLine(c.getId(), formatDate(c.getLineDate()), c.getCategory(), c.getAmount(), c.getNote())).toList(),
                FinancialLedgerService.byKind(lines, FinancialLine.PASSTHROUGH).stream()
                        .map(p -> new PassThroughLine(p.getId(), p.getName(), p.getAmount(), p.getNote(), p.getSourceRuleId(), p.getCategory())).toList()
        );
    }

    private static String formatDate(LocalDate date) {
        return date == null ? null : date.format(DATE_FORMAT);
    }
}
