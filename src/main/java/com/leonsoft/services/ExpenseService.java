package com.leonsoft.services;

import com.leonsoft.api.ExpenseRequest;
import com.leonsoft.models.Booking;
import com.leonsoft.models.BookingCost;
import com.leonsoft.models.Expense;
import com.leonsoft.repositories.BookingCostRepository;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.ExpenseRepository;
import com.leonsoft.repositories.RoomRepository;
import java.util.List;
import java.util.Objects;
import java.util.Set;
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
    private final CurrentUserProvider currentUserProvider;
    private final BookingCostRepository costRepository;

    // Kept for unit tests that do not exercise booking-cost duplicate detection.
    public ExpenseService(ExpenseRepository repo, RoomRepository roomRepository, BookingRepository bookingRepository,
                          CurrentUserProvider currentUserProvider) {
        this(repo, roomRepository, bookingRepository, currentUserProvider, null);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public ExpenseService(ExpenseRepository repo, RoomRepository roomRepository, BookingRepository bookingRepository,
                          CurrentUserProvider currentUserProvider, BookingCostRepository costRepository) {
        this.repo = repo;
        this.roomRepository = roomRepository;
        this.bookingRepository = bookingRepository;
        this.currentUserProvider = currentUserProvider;
        this.costRepository = costRepository;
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
        String categoryId = com.leonsoft.models.ExpenseCategoryOption.normalizedId(request.categoryId());
        if (normalize(request.categoryId()) != null && categoryId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Expense category not found.");
        }
        String bookingId = normalize(request.bookingId());
        if (bookingId != null) {
            Booking booking = bookingRepository.findById(bookingId)
                  .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Booking not found."));
            if (!Objects.equals(request.propertyId(), booking.getRoomId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Booking does not belong to the selected property.");
            }
            rejectDuplicateBookingCost(bookingId, categoryId);
        }
        e.setPropertyId(request.propertyId());
        e.setBookingId(bookingId);
        e.setCategoryId(categoryId);
        e.setExpenseDate(request.expenseDate());
        e.setAmount(BookingsUtils.normalizeMoney(request.amount()));
        e.setVendor(normalize(request.vendor()));
        e.setNote(normalize(request.note()));
    }

    private void rejectDuplicateBookingCost(String bookingId, String categoryId) {
        if (costRepository == null || categoryId == null) return;
        Set<String> equivalents = com.leonsoft.models.ExpenseCategoryOption.equivalentCostCategories(categoryId);
        if (equivalents.isEmpty()) return;
        List<BookingCost> costs = costRepository.findByBookingIdOrderByCostDateAsc(bookingId);
        boolean duplicate = costs.stream().anyMatch(c -> equivalents.contains(com.leonsoft.models.ExpenseCategoryOption.normalizedId(c.getCategory())));
        if (duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This booking already has a " + com.leonsoft.models.ExpenseCategoryOption.labelFor(categoryId)
                            + " cost. Record it in the booking's Costs instead of a linked expense to avoid double counting.");
        }
    }

    private static String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
