package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

import com.leonsoft.api.ExpenseRequest;
import com.leonsoft.models.Asset;
import com.leonsoft.models.Booking;
import com.leonsoft.models.FinancialLine;
import com.leonsoft.repositories.AssetRepository;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.FinancialLineRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class FinancialLedgerServiceTest {

    @Mock
    private FinancialLineRepository repo;
    @Mock
    private AssetRepository assetRepository;
    @Mock
    private BookingRepository bookingRepository;
    @Mock
    private CurrentUserProvider currentUserProvider;
    @InjectMocks
    private FinancialLedgerService ledger;

    @BeforeEach
    void setUp() {
        lenient().when(currentUserProvider.getCurrentUser()).thenReturn(Optional.empty());
    }

    private static ExpenseRequest request(String bookingId, String categoryId) {
        return new ExpenseRequest("room-1", bookingId, categoryId, LocalDate.of(2026, 1, 15),
              new BigDecimal("12.50"), null, null);
    }

    @Test
    void createsExpenseWithValidReferences() {
        when(assetRepository.findById("room-1")).thenReturn(Optional.of(new Asset("room-1", "rooms", "APT 1")));
        when(repo.save(any(FinancialLine.class))).thenAnswer(i -> i.getArgument(0));

        FinancialLine saved = ledger.createExpense(request(null, " cleaning "));

        assertEquals("CLEANING", saved.getCategory());
        assertNull(saved.getBookingId());
        assertEquals(new BigDecimal("12.50"), saved.getAmount());
        assertEquals("rooms", saved.getAssetType());
    }

    @Test
    void rejectsUnknownCategory() {
        when(assetRepository.findById("room-1")).thenReturn(Optional.of(new Asset("room-1", "rooms", "APT 1")));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
              () -> ledger.createExpense(request(null, "cat-1")));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getMessage().contains("Expense category not found."));
    }

    @Test
    void rejectsUnknownBooking() {
        when(assetRepository.findById("room-1")).thenReturn(Optional.of(new Asset("room-1", "rooms", "APT 1")));
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
              () -> ledger.createExpense(request("booking-1", null)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void rejectsBookingFromAnotherProperty() {
        Booking booking = new Booking();
        booking.setAssetId("room-2");
        when(assetRepository.findById("room-1")).thenReturn(Optional.of(new Asset("room-1", "rooms", "APT 1")));
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.of(booking));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
              () -> ledger.createExpense(request("booking-1", null)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getMessage().contains("does not belong"));
    }

    @Test
    void acceptsBookingFromSameProperty() {
        Booking booking = new Booking();
        booking.setAssetId("room-1");
        when(assetRepository.findById("room-1")).thenReturn(Optional.of(new Asset("room-1", "rooms", "APT 1")));
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.of(booking));
        when(repo.save(any(FinancialLine.class))).thenAnswer(i -> i.getArgument(0));

        FinancialLine saved = ledger.createExpense(request("booking-1", null));

        assertEquals("booking-1", saved.getBookingId());
    }

    @Test
    void rejectsLinkedExpenseThatDuplicatesACost() {
        Booking booking = new Booking();
        booking.setAssetId("room-1");
        FinancialLine cost = cost("CLEANING", "40.00");
        when(assetRepository.findById("room-1")).thenReturn(Optional.of(new Asset("room-1", "rooms", "APT 1")));
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.of(booking));
        when(repo.findAllByBookingIdOrderByLineDateAsc("booking-1")).thenReturn(List.of(cost));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> ledger.createExpense(request("booking-1", "CLEANING")));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertTrue(ex.getMessage().contains("double counting"));
    }

    @Test
    void reportsDuplicateLinkedExpenseInChecks() {
        FinancialLine cost = cost("EXTRA_CLEANING", "40.00");
        when(repo.findAllByBookingIdOrderByLineDateAsc("booking-1")).thenReturn(List.of(cost));
        FinancialLine expense = new FinancialLine("e1", FinancialLine.EXPENSE);
        expense.setBookingId("booking-1");
        expense.setCategory("CLEANING");
        expense.setAmount(new BigDecimal("30.00"));

        FinancialLedgerService.DuplicateChecks checks = ledger.checkDuplicateLinkedExpenses(List.of(expense));

        assertEquals(1L, checks.count());
        assertEquals(new BigDecimal("30.00"), checks.amount());
    }

    @Test
    void rejectsUnknownProperty() {
        when(assetRepository.findById("room-1")).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> ledger.createExpense(request(null, null)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getMessage().contains("Property not found."));
    }

    @Test
    void normalizesBlankIdsAndRoundsAmount() {
        when(assetRepository.findById("room-1")).thenReturn(Optional.of(new Asset("room-1", "rooms", "APT 1")));
        when(repo.save(any(FinancialLine.class))).thenAnswer(i -> i.getArgument(0));

        ExpenseRequest req = new ExpenseRequest("room-1", "   ", "", LocalDate.of(2026, 1, 15),
                new BigDecimal("12.499"), "  ACME  ", "  note  ");
        FinancialLine saved = ledger.createExpense(req);

        assertNull(saved.getBookingId());
        assertNull(saved.getCategory());
        assertEquals(new BigDecimal("12.50"), saved.getAmount());
        assertEquals("ACME", saved.getMethod());
        assertEquals("note", saved.getNote());
        assertEquals("room-1", saved.getAssetId());
        assertEquals(LocalDate.of(2026, 1, 15), saved.getLineDate());
    }

    @Test
    void updateRejectsMissingExpense() {
        when(repo.findById("missing")).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> ledger.updateExpense("missing", request(null, null)));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void deleteRejectsMissingExpense() {
        when(repo.findById("missing")).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> ledger.deleteExpense("missing"));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void getAllDelegatesToRepositoryOrder() {
        FinancialLine expense = new FinancialLine("e1", FinancialLine.EXPENSE);
        when(repo.findAllByOrderByLineDateDesc()).thenReturn(List.of(expense));

        assertEquals(List.of(expense), ledger.allExpenses());
    }

    private static FinancialLine cost(String category, String amount) {
        FinancialLine line = new FinancialLine("c1", FinancialLine.COST);
        line.setBookingId("booking-1");
        line.setCategory(category);
        line.setAmount(new BigDecimal(amount));
        return line;
    }
}
