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
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ExpenseService {
    private static final Logger log = LoggerFactory.getLogger(ExpenseService.class);
    private final ExpenseRepository repo;
    private final RoomRepository roomRepository;
    private final BookingRepository bookingRepository;
    private final ExpenseCategoryRepository categoryRepository;
    private final CurrentUserProvider currentUserProvider;

    public ExpenseService(ExpenseRepository repo, RoomRepository roomRepository, BookingRepository bookingRepository,
                          ExpenseCategoryRepository categoryRepository, CurrentUserProvider currentUserProvider) {
        this.repo = repo;
        this.roomRepository = roomRepository;
        this.bookingRepository = bookingRepository;
        this.categoryRepository = categoryRepository;
        this.currentUserProvider = currentUserProvider;
    }

    private String currentUsername() {
        return currentUserProvider.getCurrentUser().map(u -> u.getUsername()).orElse("unknown");
    }

    public List<Expense> getAll() { return repo.findAllByOrderByExpenseDateDesc(); }

    public Expense create(ExpenseRequest request) {
        long started = System.nanoTime();
        Expense e = new Expense();
        e.setId(UUID.randomUUID().toString());
        apply(e, request);
        Expense saved = repo.save(e);
        log.info("action=expense_create status=success user={} expenseId={} propertyId={} amount={} durationMs={}",
                currentUsername(), saved.getId(), saved.getPropertyId(), saved.getAmount(), (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public Expense update(String id, ExpenseRequest request) {
        long started = System.nanoTime();
        Expense e = repo.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Expense not found."));
        apply(e, request);
        Expense saved = repo.save(e);
        log.info("action=expense_update status=success user={} expenseId={} propertyId={} amount={} durationMs={}",
                currentUsername(), saved.getId(), saved.getPropertyId(), saved.getAmount(), (System.nanoTime() - started) / 1_000_000);
        return saved;
    }

    public void delete(String id) {
        long started = System.nanoTime();
        if (!repo.existsById(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Expense not found.");
        repo.deleteById(id);
        log.info("action=expense_delete status=success user={} expenseId={} durationMs={}", currentUsername(), id, (System.nanoTime() - started) / 1_000_000);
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
