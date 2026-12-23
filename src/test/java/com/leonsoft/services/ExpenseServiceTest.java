package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

import com.leonsoft.api.ExpenseRequest;
import com.leonsoft.models.Booking;
import com.leonsoft.models.Expense;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.ExpenseRepository;
import com.leonsoft.repositories.RoomRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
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
class ExpenseServiceTest {

    @Mock
    private ExpenseRepository repo;
    @Mock
    private RoomRepository roomRepository;
    @Mock
    private BookingRepository bookingRepository;
    @Mock
    private CurrentUserProvider currentUserProvider;
    @Mock
    private com.leonsoft.repositories.BookingCostRepository costRepository;
    @InjectMocks
    private ExpenseService service;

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
        when(roomRepository.existsById("room-1")).thenReturn(true);
        when(repo.save(any(Expense.class))).thenAnswer(i -> i.getArgument(0));

        Expense saved = service.create(request(null, " cleaning "));

        assertEquals("CLEANING", saved.getCategoryId());
        assertNull(saved.getBookingId());
        assertEquals(new BigDecimal("12.50"), saved.getAmount());
    }

    @Test
    void rejectsUnknownCategory() {
        when(roomRepository.existsById("room-1")).thenReturn(true);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
              () -> service.create(request(null, "cat-1")));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getMessage().contains("Expense category not found."));
    }

    @Test
    void rejectsUnknownBooking() {
        when(roomRepository.existsById("room-1")).thenReturn(true);
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
              () -> service.create(request("booking-1", null)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void rejectsBookingFromAnotherProperty() {
        Booking booking = new Booking();
        booking.setRoomId("room-2");
        when(roomRepository.existsById("room-1")).thenReturn(true);
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.of(booking));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
              () -> service.create(request("booking-1", null)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getMessage().contains("does not belong"));
    }

    @Test
    void acceptsBookingFromSameProperty() {
        Booking booking = new Booking();
        booking.setRoomId("room-1");
        when(roomRepository.existsById("room-1")).thenReturn(true);
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.of(booking));
        when(repo.save(any(Expense.class))).thenAnswer(i -> i.getArgument(0));

        Expense saved = service.create(request("booking-1", null));

        assertEquals("booking-1", saved.getBookingId());
    }

    @Test
    void rejectsLinkedExpenseThatDuplicatesABookingCost() {
        Booking booking = new Booking();
        booking.setRoomId("room-1");
        com.leonsoft.models.BookingCost cost = new com.leonsoft.models.BookingCost();
        cost.setCategory("CLEANING");
        cost.setAmount(new BigDecimal("40.00"));
        when(roomRepository.existsById("room-1")).thenReturn(true);
        when(bookingRepository.findById("booking-1")).thenReturn(Optional.of(booking));
        when(costRepository.findByBookingIdOrderByCostDateAsc("booking-1")).thenReturn(java.util.List.of(cost));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.create(request("booking-1", "CLEANING")));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
        assertTrue(ex.getMessage().contains("double counting"));
    }

    @Test
    void rejectsUnknownProperty() {
        when(roomRepository.existsById("room-1")).thenReturn(false);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.create(request(null, null)));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
        assertTrue(ex.getMessage().contains("Property not found."));
    }

    @Test
    void normalizesBlankIdsAndRoundsAmount() {
        when(roomRepository.existsById("room-1")).thenReturn(true);
        when(repo.save(any(Expense.class))).thenAnswer(i -> i.getArgument(0));

        ExpenseRequest req = new ExpenseRequest("room-1", "   ", "", LocalDate.of(2026, 1, 15),
                new BigDecimal("12.499"), "  ACME  ", "  note  ");
        Expense saved = service.create(req);

        assertNull(saved.getBookingId());
        assertNull(saved.getCategoryId());
        assertEquals(new BigDecimal("12.50"), saved.getAmount());
        assertEquals("ACME", saved.getVendor());
        assertEquals("note", saved.getNote());
        assertEquals("room-1", saved.getPropertyId());
        assertEquals(LocalDate.of(2026, 1, 15), saved.getExpenseDate());
    }

    @Test
    void updateRejectsMissingExpense() {
        when(repo.findById("missing")).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.update("missing", request(null, null)));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void deleteRejectsMissingExpense() {
        when(repo.existsById("missing")).thenReturn(false);

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> service.delete("missing"));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void getAllDelegatesToRepositoryOrder() {
        Expense expense = new Expense();
        when(repo.findAllByOrderByExpenseDateDesc()).thenReturn(java.util.List.of(expense));

        assertEquals(java.util.List.of(expense), service.getAll());
    }
}
