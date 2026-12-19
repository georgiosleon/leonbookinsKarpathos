package com.leonsoft.services;

import com.leonsoft.api.ExpenseRequest;
import com.leonsoft.models.Booking;
import com.leonsoft.models.Expense;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.ExpenseCategoryRepository;
import com.leonsoft.repositories.ExpenseRepository;
import com.leonsoft.repositories.RoomRepository;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ExpenseService {
    private final ExpenseRepository repo;
    private final RoomRepository roomRepository;
    private final BookingRepository bookingRepository;
    private final ExpenseCategoryRepository categoryRepository;

    public ExpenseService(ExpenseRepository repo, RoomRepository roomRepository, BookingRepository bookingRepository,
                          ExpenseCategoryRepository categoryRepository) {
        this.repo = repo;
        this.roomRepository = roomRepository;
        this.bookingRepository = bookingRepository;
        this.categoryRepository = categoryRepository;
    }

    public List<Expense> getAll() { return repo.findAllByOrderByExpenseDateDesc(); }

    public Expense create(ExpenseRequest request) {
        Expense e = new Expense();
        e.setId(UUID.randomUUID().toString());
        apply(e, request);
        return repo.save(e);
    }

    public Expense update(String id, ExpenseRequest request) {
        Expense e = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Expense not found."));
        apply(e, request);
        return repo.save(e);
    }

    public void delete(String id) {
        if (!repo.existsById(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Expense not found.");
        repo.deleteById(id);
    }

    private void apply(Expense e, ExpenseRequest request) {
        if (!roomRepository.existsById(request.propertyId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Property not found.");
        }
        String categoryId = normalize(request.categoryId());
        if (categoryId != null && !categoryRepository.existsById(categoryId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Expense category not found.");
        }
        String bookingId = normalize(request.bookingId());
        if (bookingId != null) {
            Booking booking = bookingRepository.findById(bookingId)
                  .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Booking not found."));
            if (!Objects.equals(request.propertyId(), booking.getRoomId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Booking does not belong to the selected property.");
            }
        }
        e.setPropertyId(request.propertyId());
        e.setBookingId(bookingId);
        e.setCategoryId(categoryId);
        e.setExpenseDate(request.expenseDate());
        e.setAmount(BookingsUtils.normalizeMoney(request.amount()));
        e.setVendor(normalize(request.vendor()));
        e.setNote(normalize(request.note()));
    }

    private static String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
