package com.leonsoft.services;

import com.leonsoft.api.BookingRequest;
import com.leonsoft.api.CostRequest;
import com.leonsoft.api.ExpenseRequest;
import com.leonsoft.api.PassthroughRequest;
import com.leonsoft.api.PaymentRequest;
import com.leonsoft.models.Asset;
import com.leonsoft.models.Booking;
import com.leonsoft.models.ExpenseCategoryOption;
import com.leonsoft.models.FinancialLine;
import com.leonsoft.repositories.AssetRepository;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.FinancialLineRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FinancialLedgerService {
    public record DuplicateChecks(long count, BigDecimal amount) {}

    private final FinancialLineRepository repo;
    private final AssetRepository assetRepository;
    private final BookingRepository bookingRepository;

    public FinancialLedgerService(FinancialLineRepository repo, AssetRepository assetRepository, BookingRepository bookingRepository) {
        this.repo = repo;
        this.assetRepository = assetRepository;
        this.bookingRepository = bookingRepository;
    }

    public void replaceLines(String bookingId, String assetId, String assetType, BookingRequest request) {
        repo.deleteAllByBookingIdAndKindNot(bookingId, FinancialLine.EXPENSE);
        List<FinancialLine> lines = new ArrayList<>();
        for (PaymentRequest r : request.payments()) {
            FinancialLine line = baseLine(bookingId, assetId, assetType, FinancialLine.PAYMENT);
            line.setLineDate(parseDate(r.paymentDate()));
            line.setAmount(BookingsUtils.normalizeMoney(r.amount()));
            line.setMethod(trim(r.method()));
            line.setNote(trim(r.note()));
            lines.add(line);
        }
        for (CostRequest r : request.costs()) {
            FinancialLine line = baseLine(bookingId, assetId, assetType, FinancialLine.COST);
            line.setLineDate(parseDate(r.costDate()));
            line.setCategory(trim(r.category()));
            line.setAmount(BookingsUtils.normalizeMoney(r.amount()));
            line.setNote(trim(r.note()));
            lines.add(line);
        }
        for (PassthroughRequest r : request.passThroughs()) {
            FinancialLine line = baseLine(bookingId, assetId, assetType, FinancialLine.PASSTHROUGH);
            line.setName(trim(r.name()));
            line.setCategory(trim(r.category()));
            line.setAmount(BookingsUtils.normalizeMoney(r.amount()));
            line.setNote(trim(r.note()));
            line.setSourceRuleId(trim(r.sourceRuleId()));
            lines.add(line);
        }
        repo.saveAll(lines);
    }

    public void replaceLines(String bookingId, BookingRequest request) {
        Booking booking = bookingRepository.findById(bookingId).orElse(null);
        replaceLines(bookingId, booking == null ? null : booking.getAssetId(),
                booking == null ? null : booking.getAssetType(), request);
    }

    private FinancialLine baseLine(String bookingId, String assetId, String assetType, String kind) {
        FinancialLine line = new FinancialLine(UUID.randomUUID().toString(), kind);
        line.setBookingId(bookingId);
        line.setAssetId(assetId);
        line.setAssetType(assetType);
        return line;
    }

    public void loadTotals(Booking booking) {
        if (booking == null || booking.getId() == null) return;
        List<FinancialLine> lines = repo.findAllByBookingIdOrderByLineDateAsc(booking.getId());
        BigDecimal received = sum(lines, FinancialLine.PAYMENT);
        BigDecimal costs = sum(lines, FinancialLine.COST);
        BigDecimal pass = sum(lines, FinancialLine.PASSTHROUGH);
        booking.setReceivedTotal(BookingsUtils.normalizeMoney(received));
        booking.setCostsTotal(BookingsUtils.normalizeMoney(costs));
        booking.setPassThroughTotal(BookingsUtils.normalizeMoney(pass));
        BigDecimal gross = booking.getGrossTotal() == null ? BigDecimal.ZERO : booking.getGrossTotal();
        booking.setBalance(BookingsUtils.normalizeMoney(gross.subtract(received)));
    }

    public void loadTotals(List<Booking> bookings) {
        for (Booking b : bookings) loadTotals(b);
    }

    public List<FinancialLine> payments(String bookingId) { return byKindAndBooking(bookingId, FinancialLine.PAYMENT); }
    public List<FinancialLine> costs(String bookingId) { return byKindAndBooking(bookingId, FinancialLine.COST); }
    public List<FinancialLine> passThroughs(String bookingId) { return byKindAndBooking(bookingId, FinancialLine.PASSTHROUGH); }
    public List<FinancialLine> lines(String bookingId) { return repo.findAllByBookingIdOrderByLineDateAsc(bookingId); }
    public List<FinancialLine> allExpenses() { return byKind(repo.findAllByOrderByLineDateDesc(), FinancialLine.EXPENSE); }
    public List<FinancialLine> expensesBetween(LocalDate from, LocalDate to) {
        return byKind(repo.findAllByLineDateBetweenOrderByLineDateDesc(from, to), FinancialLine.EXPENSE);
    }

    public void deleteBookingLines(String bookingId) {
        repo.deleteAllByBookingIdAndKindNot(bookingId, FinancialLine.EXPENSE);
    }

    public FinancialLine createExpense(ExpenseRequest request) {
        FinancialLine line = baseLine(UUID.randomUUID().toString(), null, null, FinancialLine.EXPENSE);
        applyExpense(line, request);
        return repo.save(line);
    }

    public FinancialLine updateExpense(String id, ExpenseRequest request) {
        FinancialLine line = repo.findById(id)
                .filter(l -> FinancialLine.EXPENSE.equals(l.getKind()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Expense not found."));
        applyExpense(line, request);
        return repo.save(line);
    }

    public void deleteExpense(String id) {
        FinancialLine line = repo.findById(id)
                .filter(l -> FinancialLine.EXPENSE.equals(l.getKind()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Expense not found."));
        repo.delete(line);
    }

    private void applyExpense(FinancialLine line, ExpenseRequest request) {
        String assetId = trim(request.assetId());
        Asset asset = assetId == null ? null : assetRepository.findById(assetId).orElse(null);
        if (asset == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Property not found.");
        }
        String categoryId = ExpenseCategoryOption.normalizedId(request.categoryId());
        if (normalize(request.categoryId()) != null && categoryId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Expense category not found.");
        }
        String bookingId = normalize(request.bookingId());
        if (bookingId != null) {
            Booking booking = bookingRepository.findById(bookingId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Booking not found."));
            if (!Objects.equals(assetId, booking.getAssetId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Booking does not belong to the selected property.");
            }
            if (hasDuplicateCost(bookingId, categoryId)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "This booking already has a " + ExpenseCategoryOption.labelFor(categoryId)
                                + " cost. Record it in the booking's Costs instead of a linked expense to avoid double counting.");
            }
        }
        line.setAssetId(assetId);
        line.setAssetType(asset.getAssetType());
        line.setBookingId(bookingId);
        line.setCategory(categoryId);
        line.setLineDate(request.expenseDate());
        line.setAmount(BookingsUtils.normalizeMoney(request.amount()));
        line.setMethod(normalize(request.vendor()));
        line.setNote(normalize(request.note()));
    }

    /** Single duplicate rule shared by write-time rejection and profit checks. */
    public boolean hasDuplicateCost(String bookingId, String categoryId) {
        if (bookingId == null || categoryId == null) return false;
        Set<String> equivalents = ExpenseCategoryOption.equivalentCostCategories(categoryId);
        if (equivalents.isEmpty()) return false;
        return costs(bookingId).stream()
                .anyMatch(c -> equivalents.contains(ExpenseCategoryOption.normalizedId(c.getCategory())));
    }

    public DuplicateChecks checkDuplicateLinkedExpenses(List<FinancialLine> expenses) {
        long count = 0;
        BigDecimal amount = BigDecimal.ZERO;
        Set<String> checked = new java.util.HashSet<>();
        for (FinancialLine e : expenses) {
            if (e.getBookingId() == null || e.getBookingId().isBlank()) continue;
            String category = ExpenseCategoryOption.normalizedId(e.getCategory());
            if (category == null) continue;
            if (checked.add(e.getBookingId() + "|" + category) && hasDuplicateCost(e.getBookingId(), category)) {
                count++;
                amount = amount.add(e.getAmount() == null ? BigDecimal.ZERO : e.getAmount());
            }
        }
        return new DuplicateChecks(count, BookingsUtils.normalizeMoney(amount));
    }

    public static BigDecimal sum(List<FinancialLine> lines, String kind) {
        return byKind(lines, kind).stream()
                .map(FinancialLine::getAmount)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    public static List<FinancialLine> byKind(List<FinancialLine> lines, String kind) {
        return lines.stream().filter(l -> kind.equals(l.getKind())).toList();
    }

    private List<FinancialLine> byKindAndBooking(String bookingId, String kind) {
        return byKind(repo.findAllByBookingIdOrderByLineDateAsc(bookingId), kind);
    }

    private static String trim(String value) { return value == null || value.isBlank() ? null : value.trim(); }
    private static String normalize(String value) { return trim(value); }
    private static LocalDate parseDate(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return LocalDate.parse(value.trim(), java.time.format.DateTimeFormatter.ofPattern("dd/MM/uuuu")
                    .withResolverStyle(java.time.format.ResolverStyle.STRICT));
        } catch (Exception e) {
            return null;
        }
    }
}
