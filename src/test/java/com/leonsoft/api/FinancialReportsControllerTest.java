package com.leonsoft.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.leonsoft.models.Booking;
import com.leonsoft.models.BookingPassThrough;
import com.leonsoft.models.BookingStatus;
import com.leonsoft.models.Expense;
import com.leonsoft.models.Room;
import com.leonsoft.repositories.BookingCostRepository;
import com.leonsoft.repositories.BookingPassThroughRepository;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.ExpenseRepository;
import com.leonsoft.repositories.RoomRepository;
import com.leonsoft.services.ClimateFeeRateService;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class FinancialReportsControllerTest {

    @Mock
    private BookingRepository bookingRepository;
    @Mock
    private RoomRepository roomRepository;
    @Mock
    private ExpenseRepository expenseRepository;
    @Mock
    private ClimateFeeRateService climateFeeRateService;
    @Mock
    private com.leonsoft.services.BookingFinancialsService financialsService;
    @Mock
    private BookingPassThroughRepository passThroughRepository;
    @Mock
    private BookingCostRepository costRepository;
    @InjectMocks
    private FinancialReportsController controller;

    @Test
    void profitCalculatesTotalsFromBookableBookingsAndExpenses() {
        Room room = new Room("room-1", "rooms", "APT 1");
        when(roomRepository.findAllOrderedForDisplay()).thenReturn(List.of(room));

        Booking inRange = booking("b1", "room-1", LocalDate.of(2026, 1, 10), LocalDate.of(2026, 1, 12),
                BookingStatus.PAID, 2, "100.00", "10.00", "5.00", "85.00", "0.00");
        Booking cancelled = booking("b2", "room-1", LocalDate.of(2026, 1, 15), LocalDate.of(2026, 1, 16),
                BookingStatus.CANCELLED, 1, "200.00", "20.00", "0.00", "0.00", "180.00");
        Booking outOfRange = booking("b3", "room-1", LocalDate.of(2025, 12, 31), LocalDate.of(2026, 1, 2),
                BookingStatus.ACTIVE, 2, "50.00", "0.00", "0.00", "50.00", "0.00");
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(inRange, cancelled, outOfRange));

        Expense expense = new Expense();
        expense.setId("e1");
        expense.setPropertyId("room-1");
        expense.setExpenseDate(LocalDate.of(2026, 1, 20));
        expense.setAmount(new BigDecimal("30.00"));
        when(expenseRepository.findByExpenseDateBetweenOrderByExpenseDateDesc(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31)))
                .thenReturn(List.of(expense));
        when(passThroughRepository.findByBookingId("b1")).thenReturn(List.of(passThrough("Climate fee", "5.00")));

        FinancialReportsController.ProfitReport report = controller.profit(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31), null);

        assertEquals(new BigDecimal("100.00"), report.grossRent());
        assertEquals(new BigDecimal("10.00"), report.commission());
        assertEquals(new BigDecimal("5.00"), report.climateFeePassThrough());
        assertEquals(new BigDecimal("30.00"), report.ownerExpenses());
        assertEquals(new BigDecimal("55.00"), report.netBeforeOwnerTax());
        assertEquals(new BigDecimal("85.00"), report.received());
        assertEquals(new BigDecimal("0.00"), report.balance());
        assertEquals(1, report.rows().size());
        FinancialReportsController.ProfitRow row = report.rows().get(0);
        assertEquals("APT 1", row.propertyName());
        assertEquals(1L, row.bookings());
        assertEquals(2L, row.nights());
        assertEquals(1, report.expensesByCategory().size());
        assertEquals("Uncategorized", report.expensesByCategory().get(0).categoryName());
        assertEquals(new BigDecimal("30.00"), report.expensesByCategory().get(0).amount());
    }

    @Test
    void profitLoadsTransientTotalsFromFinancialLines() {
        Room room = new Room("room-1", "rooms", "APT 1");
        when(roomRepository.findAllOrderedForDisplay()).thenReturn(List.of(room));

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
        }).when(financialsService).loadTotals(anyList());
        when(passThroughRepository.findByBookingId("b1")).thenReturn(List.of(passThrough("Climate fee", "5.00")));

        FinancialReportsController.ProfitReport report = controller.profit(LocalDate.of(2026, 1, 1), LocalDate.of(2026, 1, 31), null);

        verify(financialsService).loadTotals(anyList());
        assertEquals(new BigDecimal("10.00"), report.commission());
        assertEquals(new BigDecimal("5.00"), report.climateFeePassThrough());
        assertEquals(new BigDecimal("40.00"), report.received());
        assertEquals(new BigDecimal("60.00"), report.balance());
        assertEquals(new BigDecimal("85.00"), report.netBeforeOwnerTax());
    }

    @Test
    void profitSplitsPassThroughsAndReportsFinancialChecks() {
        Room room = new Room("room-1", "rooms", "APT 1");
        when(roomRepository.findAllOrderedForDisplay()).thenReturn(List.of(room));
        when(climateFeeRateService.nightlyRate(any(), any(LocalDate.class))).thenReturn(new BigDecimal("8.00"));

        Booking booking = booking("b1", "room-1", LocalDate.of(2026, 4, 1), LocalDate.of(2026, 4, 3),
                BookingStatus.ACTIVE, 2, "100.00", "20.00", "19.00", "100.00", "0.00");
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(booking));
        when(passThroughRepository.findByBookingId("b1")).thenReturn(List.of(
                passThrough("Climate fee", "16.00"), passThrough("City tax", "3.00")));

        Expense expense = new Expense();
        expense.setId("e1");
        expense.setPropertyId("room-1");
        expense.setBookingId("b1");
        expense.setCategoryId("CLEANING");
        expense.setExpenseDate(LocalDate.of(2026, 4, 2));
        expense.setAmount(new BigDecimal("30.00"));
        when(expenseRepository.findByExpenseDateBetweenOrderByExpenseDateDesc(LocalDate.of(2026, 4, 1), LocalDate.of(2026, 4, 30)))
                .thenReturn(List.of(expense));
        com.leonsoft.models.BookingCost cost = new com.leonsoft.models.BookingCost();
        cost.setCategory("CLEANING");
        when(costRepository.findByBookingIdOrderByCostDateAsc("b1")).thenReturn(List.of(cost));

        FinancialReportsController.ProfitReport report = controller.profit(LocalDate.of(2026, 4, 1), LocalDate.of(2026, 4, 30), null);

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

    private static BookingPassThrough passThrough(String name, String amount) {
        BookingPassThrough line = new BookingPassThrough();
        line.setName(name);
        line.setAmount(new BigDecimal(amount));
        return line;
    }

    @Test
    void strDeclarationsFiltersByMonthAndBuildsWarnings() {
        Room room = new Room("room-1", "rooms", "APT 1");
        room.setAmaNumber("AMA-1");
        when(roomRepository.findAllOrderedForDisplay()).thenReturn(List.of(room));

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

        FinancialReportsController.StrDeclarationReport report = controller.strDeclarations(YearMonth.of(2026, 2), null);

        assertEquals("2026-02", report.month());
        assertEquals(LocalDate.of(2026, 3, 20), report.dueDate());
        assertEquals(2, report.count());
        assertEquals(new BigDecimal("500.00"), report.totalGrossRent());
        assertEquals("", report.rows().get(0).warnings());
        assertEquals("MISSING_GUEST_ID,MISSING_RENT", report.rows().get(1).warnings());
    }

    @Test
    void climateFeeUsesOverlapNightsAndPerNightRate() {
        Room room = new Room("room-1", "rooms", "APT 1");
        room.setClimateFeeType("APARTMENT_ROOM");
        when(roomRepository.findAllOrderedForDisplay()).thenReturn(List.of(room));

        // Overlaps month boundary: Mar 30..Apr 3 means April nights are Apr 1 and Apr 2 (end-exclusive).
        Booking booking = booking("b1", "room-1", LocalDate.of(2026, 3, 30), LocalDate.of(2026, 4, 3),
                BookingStatus.ACTIVE, 4, "100.00", "0.00", "0.00", "0.00", "100.00");
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(booking));
        when(climateFeeRateService.nightlyRate(any(), any(LocalDate.class))).thenAnswer(invocation -> {
            LocalDate date = invocation.getArgument(1);
            return date.getMonthValue() == 3 ? new BigDecimal("2.00") : new BigDecimal("8.00");
        });

        FinancialReportsController.ClimateFeeReport report = controller.climateFee(YearMonth.of(2026, 4), null);

        assertEquals("2026-04", report.month());
        assertEquals(LocalDate.of(2026, 5, 31), report.dueDate());
        assertEquals(1, report.rows().size());
        FinancialReportsController.ClimateFeeRow row = report.rows().get(0);
        assertEquals(2L, row.nightsInMonth());
        assertEquals(new BigDecimal("16.00"), row.feeAmount());
        assertEquals(new BigDecimal("8.00"), row.nightlyRate());
        assertEquals(2L, report.nightsInMonth());
        assertEquals(new BigDecimal("16.00"), report.totalFee());
    }

    @Test
    void climateFeeUsesTypeSeasonRate() {
        Room room = new Room("room-1", "rooms", "APT 1");
        room.setClimateFeeType("APARTMENT_ROOM");
        when(roomRepository.findAllOrderedForDisplay()).thenReturn(List.of(room));

        Booking booking = booking("b1", "room-1", LocalDate.of(2026, 4, 1), LocalDate.of(2026, 4, 4),
                BookingStatus.ACTIVE, 3, "100.00", "0.00", "0.00", "0.00", "100.00");
        when(bookingRepository.findAllByOrderByStartDateAsc()).thenReturn(List.of(booking));
        when(climateFeeRateService.nightlyRate(any(), any(LocalDate.class))).thenReturn(new BigDecimal("8.00"));

        FinancialReportsController.ClimateFeeReport report = controller.climateFee(YearMonth.of(2026, 4), null);

        FinancialReportsController.ClimateFeeRow row = report.rows().get(0);
        assertEquals(3L, row.nightsInMonth());
        assertEquals(new BigDecimal("8.00"), row.nightlyRate());
        assertEquals(new BigDecimal("24.00"), row.feeAmount());
        assertEquals(new BigDecimal("24.00"), report.totalFee());
    }

    private static Booking booking(String id, String roomId, LocalDate start, LocalDate end, BookingStatus status,
                                   int nights, String grossTotal, String costsTotal, String passThroughTotal, String receivedTotal, String balance) {
        Booking b = new Booking();
        b.setId(id);
        b.setRoomId(roomId);
        b.setStartDate(start);
        b.setEndDate(end);
        b.setStatus(status);
        b.setNumOfNights(nights);
        b.setGrossTotal(grossTotal == null ? null : new BigDecimal(grossTotal));
        b.setCostsTotal(new BigDecimal(costsTotal));
        b.setPassThroughTotal(new BigDecimal(passThroughTotal));
        b.setReceivedTotal(new BigDecimal(receivedTotal));
        b.setBalance(new BigDecimal(balance));
        b.setBalance(new BigDecimal(balance));
        b.setName("Guest");
        return b;
    }
}
