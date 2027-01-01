package com.leonsoft.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.leonsoft.models.Asset;
import com.leonsoft.models.Booking;
import com.leonsoft.models.BookingStatus;
import com.leonsoft.models.FinancialLine;
import com.leonsoft.plugins.rooms.RoomClimateFeePolicy;
import com.leonsoft.plugins.rooms.RoomsStatutoryService;
import com.leonsoft.repositories.AssetRepository;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.services.FinancialLedgerService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class FinancialReportsControllerTest {

    @Mock
    private BookingRepository bookingRepository;
    @Mock
    private AssetRepository assetRepository;
    @Mock
    private FinancialLedgerService ledger;
    @Mock
    private RoomClimateFeePolicy climateFeePolicy;

    private FinancialReportsController controller() {
        RoomsStatutoryService roomsPlugin = new RoomsStatutoryService(bookingRepository, assetRepository, climateFeePolicy);
        return new FinancialReportsController(bookingRepository, assetRepository, ledger, List.of(roomsPlugin));
    }

    @Test
    void profitCalculatesTotalsFromBookableBookingsAndExpenses() {
        Asset room = new Asset("room-1", "rooms", "APT 1");
        when(assetRepository.findAllOrderedForDisplay()).thenReturn(List.of(room));

        Booking inRange = booking("b1", "room-1", LocalDate.of(2026, 1, 10), LocalDate.of(2026, 1, 12),
                BookingStatus.PAID, 2, "100.00", "10.00", "5.00", "85.00", "0.00");
        Booking cancelled = booking("b2", "room-1", LocalDate.of(2026, 1, 15), LocalDate.of(2026, 1, 16),
                BookingStatus.CANCELLED, 1, "200.00", "20.00", "0.00", "0.00", "180.00");
        Booking outOfRange = booking("b3", "room-1", LocalDate.of(2025, 12, 31), LocalDate.of(2026, 1, 2),
                BookingStatus.ACTIVE, 2, "50.00", "0.00", "0.00", "50.00", "0.00");
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(inRange, cancelled, outOfRange));

        FinancialLine expense = line("e1", FinancialLine.EXPENSE, "room-1", "2026-01-20", "30.00");
        when(ledger.expensesBetween(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31))).thenReturn(List.of(expense));
        when(ledger.lines("b1")).thenReturn(List.of(passThrough("Climate fee", "5.00", "CLIMATE_FEE")));
        when(ledger.checkDuplicateLinkedExpenses(anyList())).thenReturn(new FinancialLedgerService.DuplicateChecks(0, BigDecimal.ZERO));

        FinancialReportsController.ProfitReport report = controller().profit(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31), null, null);

        assertEquals("Climate fee", report.statutoryLabel());
        assertEquals(new BigDecimal("100.00"), report.grossRent());
        assertEquals(new BigDecimal("10.00"), report.commission());
        assertEquals(new BigDecimal("5.00"), report.climateFeePassThrough());
        assertEquals(new BigDecimal("30.00"), report.ownerExpenses());
        assertEquals(new BigDecimal("55.00"), report.netBeforeOwnerTax());
        assertEquals(new BigDecimal("85.00"), report.received());
        assertEquals(new BigDecimal("0.00"), report.balance());
        assertEquals(1, report.rows().size());
        FinancialReportsController.ProfitRow row = report.rows().get(0);
        assertEquals("APT 1", row.assetName());
        assertEquals(1L, row.bookings());
        assertEquals(2L, row.nights());
        assertEquals(1, report.expensesByCategory().size());
        assertEquals("Uncategorized", report.expensesByCategory().get(0).categoryName());
        assertEquals(new BigDecimal("30.00"), report.expensesByCategory().get(0).amount());
    }

    @Test
    void profitLoadsTransientTotalsFromFinancialLines() {
        Asset room = new Asset("room-1", "rooms", "APT 1");
        when(assetRepository.findAllOrderedForDisplay()).thenReturn(List.of(room));

        Booking booking = booking("b1", "room-1", LocalDate.of(2026, 1, 10), LocalDate.of(2026, 1, 12),
                BookingStatus.ACTIVE, 2, "100.00", "0.00", "0.00", "0.00", "100.00");
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(booking));
        doAnswer(invocation -> {
            @SuppressWarnings("unchecked")
            List<Booking> loaded = invocation.getArgument(0);
            loaded.forEach(b -> {
                b.setCostsTotal(new BigDecimal("10.00"));
                b.setPassThroughTotal(new BigDecimal("5.00"));
                b.setReceivedTotal(new BigDecimal("40.00"));
                b.setBalance(new BigDecimal("60.00"));
            });
            return null;
        }).when(ledger).loadTotals(anyList());
        when(ledger.lines("b1")).thenReturn(List.of(passThrough("Climate fee", "5.00", "CLIMATE_FEE")));
        when(ledger.checkDuplicateLinkedExpenses(anyList())).thenReturn(new FinancialLedgerService.DuplicateChecks(0, BigDecimal.ZERO));

        FinancialReportsController.ProfitReport report = controller().profit(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31), null, null);

        verify(ledger).loadTotals(anyList());
        assertEquals(new BigDecimal("10.00"), report.commission());
        assertEquals(new BigDecimal("5.00"), report.climateFeePassThrough());
        assertEquals(new BigDecimal("40.00"), report.received());
        assertEquals(new BigDecimal("60.00"), report.balance());
        assertEquals(new BigDecimal("85.00"), report.netBeforeOwnerTax());
    }

    @Test
    void profitSplitsStatutoryPassThroughsAndReportsFinancialChecks() {
        Asset room = new Asset("room-1", "rooms", "APT 1");
        when(assetRepository.findAllOrderedForDisplay()).thenReturn(List.of(room));
        when(climateFeePolicy.nightlyRate(any(), any(LocalDate.class))).thenReturn(new BigDecimal("8.00"));

        Booking booking = booking("b1", "room-1", LocalDate.of(2026, 4, 1), LocalDate.of(2026, 4, 3),
                BookingStatus.ACTIVE, 2, "100.00", "20.00", "19.00", "100.00", "0.00");
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(booking));
        when(ledger.lines("b1")).thenReturn(List.of(
                passThrough("Climate fee", "16.00", "CLIMATE_FEE"), passThrough("City tax", "3.00", "CITY_TAX")));
        FinancialLine expense = line("e1", FinancialLine.EXPENSE, "room-1", "2026-04-02", "30.00");
        expense.setBookingId("b1");
        expense.setCategory("CLEANING");
        when(ledger.expensesBetween(LocalDate.of(2026, 4, 1), LocalDate.of(2026, 4, 30))).thenReturn(List.of(expense));
        when(ledger.checkDuplicateLinkedExpenses(anyList())).thenReturn(new FinancialLedgerService.DuplicateChecks(1, new BigDecimal("30.00")));

        FinancialReportsController.ProfitReport report = controller().profit(LocalDate.of(2026, 4, 1), LocalDate.of(2026, 4, 30), null, null);

        assertEquals(new BigDecimal("16.00"), report.climateFeePassThrough());
        assertEquals(new BigDecimal("3.00"), report.otherPassThroughs());
        assertEquals(new BigDecimal("19.00"), report.passThroughTotal());
        assertEquals(new BigDecimal("31.00"), report.netBeforeOwnerTax());
        assertEquals(new BigDecimal("16.00"), report.checks().climateFeeExpected());
        assertEquals(new BigDecimal("16.00"), report.checks().climateFeeCollected());
        assertEquals(new BigDecimal("0.00"), report.checks().climateFeeDifference());
        assertEquals("2026-04", report.checks().climateFeeReportMonth());
        assertEquals(new BigDecimal("16.00"), report.checks().climateFeeReportTotal());
        assertEquals(1L, report.checks().duplicateLinkedExpenses());
        assertEquals(new BigDecimal("30.00"), report.checks().duplicateLinkedExpensesAmount());
    }

    @Test
    void profitForNonRoomsAssetsHasNoStatutoryChecks() {
        Asset boat = new Asset("boat-1", "boats", "Blue Boat");
        when(assetRepository.findAllOrderedForDisplay()).thenReturn(List.of(boat));

        Booking booking = booking("b1", "boat-1", LocalDate.of(2026, 6, 1), LocalDate.of(2026, 6, 3),
                BookingStatus.PAID, 2, "300.00", "30.00", "12.00", "300.00", "0.00");
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(booking));
        when(ledger.lines("b1")).thenReturn(List.of(passThrough("City tax", "12.00", "CITY_TAX")));
        when(ledger.checkDuplicateLinkedExpenses(anyList())).thenReturn(new FinancialLedgerService.DuplicateChecks(0, BigDecimal.ZERO));

        FinancialReportsController.ProfitReport report = new FinancialReportsController(bookingRepository, assetRepository, ledger, List.of())
                .profit(LocalDate.of(2026, 6, 1), LocalDate.of(2026, 6, 30), null, null);

        assertEquals(new BigDecimal("0.00"), report.climateFeePassThrough());
        assertEquals(new BigDecimal("12.00"), report.otherPassThroughs());
        assertEquals(new BigDecimal("258.00"), report.netBeforeOwnerTax());
        assertEquals(new BigDecimal("0.00"), report.checks().climateFeeExpected());
    }

    @Test
    void strDeclarationsFiltersByMonthAndBuildsWarnings() {
        Asset room = new Asset("room-1", "rooms", "APT 1");
        room.setAmaNumber("AMA-1");
        when(assetRepository.findAllOrderedForDisplay()).thenReturn(List.of(room));

        Booking inMonth = booking("b1", "room-1", LocalDate.of(2026, 1, 28), LocalDate.of(2026, 2, 2),
                BookingStatus.ACTIVE, 5, "500.00", "0.00", "0.00", "0.00", "500.00");
        inMonth.setIdentification("ID123");
        inMonth.setPlatformReservationId("PLAT-1");

        Booking missingData = booking("b2", "room-1", LocalDate.of(2026, 2, 10), LocalDate.of(2026, 2, 12),
                BookingStatus.PAID, 2, null, "0.00", "0.00", "0.00", "0.00");
        missingData.setIdentification(null);

        Booking outside = booking("b3", "room-1", LocalDate.of(2026, 3, 1), LocalDate.of(2026, 3, 3),
                BookingStatus.ACTIVE, 2, "100.00", "0.00", "0.00", "0.00", "100.00");
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(inMonth, missingData, outside));

        RoomsStatutoryService.StrDeclarationReport report = roomsStatutoryService().strDeclarations(YearMonth.of(2026, 2), null);

        assertEquals("2026-02", report.month());
        assertEquals(LocalDate.of(2026, 3, 20), report.dueDate());
        assertEquals(2, report.count());
        assertEquals(new BigDecimal("500.00"), report.totalGrossRent());
        assertEquals("", report.rows().get(0).warnings());
        assertEquals("MISSING_GUEST_ID,MISSING_RENT", report.rows().get(1).warnings());
    }

    @Test
    void climateFeeUsesOverlapNightsAndPerNightRate() {
        Asset room = new Asset("room-1", "rooms", "APT 1");
        room.setClimateFeeType("APARTMENT_ROOM");
        when(assetRepository.findAllOrderedForDisplay()).thenReturn(List.of(room));

        Booking booking = booking("b1", "room-1", LocalDate.of(2026, 3, 30), LocalDate.of(2026, 4, 3),
                BookingStatus.ACTIVE, 4, "100.00", "0.00", "0.00", "0.00", "100.00");
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(booking));
        when(climateFeePolicy.nightlyRate(any(), any(LocalDate.class))).thenAnswer(invocation -> {
            LocalDate date = invocation.getArgument(1);
            return date.getMonthValue() == 3 ? new BigDecimal("2.00") : new BigDecimal("8.00");
        });

        RoomsStatutoryService.ClimateFeeReport report = roomsStatutoryService().climateFee(YearMonth.of(2026, 4), null);

        assertEquals("2026-04", report.month());
        assertEquals(LocalDate.of(2026, 5, 31), report.dueDate());
        assertEquals(1, report.rows().size());
        RoomsStatutoryService.ClimateFeeRow row = report.rows().get(0);
        assertEquals(2L, row.nightsInMonth());
        assertEquals(new BigDecimal("16.00"), row.feeAmount());
        assertEquals(new BigDecimal("8.00"), row.nightlyRate());
        assertEquals(2L, report.nightsInMonth());
        assertEquals(new BigDecimal("16.00"), report.totalFee());
    }

    @Test
    void climateFeeUsesTypeSeasonRate() {
        Asset room = new Asset("room-1", "rooms", "APT 1");
        room.setClimateFeeType("APARTMENT_ROOM");
        when(assetRepository.findAllOrderedForDisplay()).thenReturn(List.of(room));

        Booking booking = booking("b1", "room-1", LocalDate.of(2026, 4, 1), LocalDate.of(2026, 4, 4),
                BookingStatus.ACTIVE, 3, "100.00", "0.00", "0.00", "0.00", "100.00");
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(booking));
        when(climateFeePolicy.nightlyRate(any(), any(LocalDate.class))).thenReturn(new BigDecimal("8.00"));

        RoomsStatutoryService.ClimateFeeReport report = roomsStatutoryService().climateFee(YearMonth.of(2026, 4), null);

        RoomsStatutoryService.ClimateFeeRow row = report.rows().get(0);
        assertEquals(3L, row.nightsInMonth());
        assertEquals(new BigDecimal("8.00"), row.nightlyRate());
        assertEquals(new BigDecimal("24.00"), row.feeAmount());
        assertEquals(new BigDecimal("24.00"), report.totalFee());
    }

    private RoomsStatutoryService roomsStatutoryService() {
        return new RoomsStatutoryService(bookingRepository, assetRepository, climateFeePolicy);
    }

    private static FinancialLine passThrough(String name, String amount) {
        return passThrough(name, amount, null);
    }

    private static FinancialLine passThrough(String name, String amount, String category) {
        FinancialLine line = new FinancialLine("pt-" + name, FinancialLine.PASSTHROUGH);
        line.setName(name);
        line.setCategory(category);
        line.setAmount(new BigDecimal(amount));
        return line;
    }

    private static FinancialLine line(String id, String kind, String assetId, String date, String amount) {
        FinancialLine line = new FinancialLine(id, kind);
        line.setAssetId(assetId);
        line.setLineDate(LocalDate.parse(date));
        line.setAmount(new BigDecimal(amount));
        return line;
    }

    private static Booking booking(String id, String assetId, LocalDate start, LocalDate end, BookingStatus status,
                                   int nights, String grossTotal, String costsTotal, String passThroughTotal, String receivedTotal, String balance) {
        Booking b = new Booking();
        b.setId(id);
        b.setAssetId(assetId);
        b.setStartDate(start);
        b.setEndDate(end);
        b.setStatus(status);
        b.setNumOfNights(nights);
        b.setGrossTotal(grossTotal == null ? null : new BigDecimal(grossTotal));
        b.setCostsTotal(new BigDecimal(costsTotal));
        b.setPassThroughTotal(new BigDecimal(passThroughTotal));
        b.setReceivedTotal(new BigDecimal(receivedTotal));
        b.setBalance(new BigDecimal(balance));
        b.setName("Guest");
        return b;
    }
}
