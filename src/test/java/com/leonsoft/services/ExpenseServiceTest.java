package com.leonsoft.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.leonsoft.api.ExpenseRequest;
import com.leonsoft.models.Booking;
import com.leonsoft.models.Expense;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.ExpenseCategoryRepository;
import com.leonsoft.repositories.ExpenseRepository;
import com.leonsoft.repositories.RoomRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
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
    private ExpenseCategoryRepository categoryRepository;
    @InjectMocks
    private ExpenseService service;

    private static ExpenseRequest request(String bookingId, String categoryId) {
        return new ExpenseRequest("room-1", bookingId, categoryId, LocalDate.of(2026, 1, 15),
              new BigDecimal("12.50"), null, null);
    }

    @Test
    void createsExpenseWithValidReferences() {
        when(roomRepository.existsById("room-1")).thenReturn(true);
        when(categoryRepository.existsById("cat-1")).thenReturn(true);
        when(repo.save(any(Expense.class))).thenAnswer(i -> i.getArgument(0));

        Expense saved = service.create(request(null, " cat-1 "));

        assertEquals("cat-1", saved.getCategoryId());
        assertNull(saved.getBookingId());
        assertEquals(new BigDecimal("12.50"), saved.getAmount());
    }

    @Test
    void rejectsUnknownCategory() {
        when(roomRepository.existsById("room-1")).thenReturn(true);
        when(categoryRepository.existsById("cat-1")).thenReturn(false);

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
}
