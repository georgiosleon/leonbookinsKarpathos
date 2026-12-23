package com.leonsoft.services;

import com.leonsoft.api.BookingCostRequest;
import com.leonsoft.api.BookingPassThroughRequest;
import com.leonsoft.api.BookingPaymentRequest;
import com.leonsoft.api.BookingRequest;
import com.leonsoft.models.Booking;
import com.leonsoft.models.BookingCost;
import com.leonsoft.models.BookingPassThrough;
import com.leonsoft.models.BookingPayment;
import com.leonsoft.repositories.BookingCostRepository;
import com.leonsoft.repositories.BookingPassThroughRepository;
import com.leonsoft.repositories.BookingPaymentRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class BookingFinancialsService {
    private final BookingPaymentRepository paymentRepo;
    private final BookingCostRepository costRepo;
    private final BookingPassThroughRepository passThroughRepo;

    public BookingFinancialsService(BookingPaymentRepository paymentRepo, BookingCostRepository costRepo, BookingPassThroughRepository passThroughRepo) {
        this.paymentRepo = paymentRepo;
        this.costRepo = costRepo;
        this.passThroughRepo = passThroughRepo;
    }

    public void replaceLines(String bookingId, BookingRequest request) {
        paymentRepo.deleteByBookingId(bookingId);
        costRepo.deleteByBookingId(bookingId);
        passThroughRepo.deleteByBookingId(bookingId);

        for (BookingPaymentRequest r : request.payments()) {
            BookingPayment p = new BookingPayment();
            p.setId(UUID.randomUUID().toString());
            p.setBookingId(bookingId);
            p.setPaymentDate(parseDate(r.paymentDate()));
            p.setAmount(BookingsUtils.normalizeMoney(r.amount()));
            p.setMethod(trim(r.method()));
            p.setNote(trim(r.note()));
            paymentRepo.save(p);
        }
        for (BookingCostRequest r : request.costs()) {
            BookingCost c = new BookingCost();
            c.setId(UUID.randomUUID().toString());
            c.setBookingId(bookingId);
            c.setCostDate(parseDate(r.costDate()));
            c.setCategory(trim(r.category()));
            c.setAmount(BookingsUtils.normalizeMoney(r.amount()));
            c.setNote(trim(r.note()));
            costRepo.save(c);
        }
        for (BookingPassThroughRequest r : request.passThroughs()) {
            BookingPassThrough p = new BookingPassThrough();
            p.setId(UUID.randomUUID().toString());
            p.setBookingId(bookingId);
            p.setName(trim(r.name()));
            p.setAmount(BookingsUtils.normalizeMoney(r.amount()));
            p.setNote(trim(r.note()));
            p.setSourceRuleId(trim(r.sourceRuleId()));
            passThroughRepo.save(p);
        }
    }

    public void loadTotals(Booking booking) {
        if (booking == null || booking.getId() == null) return;
        BigDecimal received = paymentRepo.findByBookingIdOrderByPaymentDateAsc(booking.getId()).stream()
                .map(BookingPayment::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal costs = costRepo.findByBookingIdOrderByCostDateAsc(booking.getId()).stream()
                .map(BookingCost::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal pass = passThroughRepo.findByBookingId(booking.getId()).stream()
                .map(BookingPassThrough::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        booking.setReceivedTotal(BookingsUtils.normalizeMoney(received));
        booking.setCostsTotal(BookingsUtils.normalizeMoney(costs));
        booking.setPassThroughTotal(BookingsUtils.normalizeMoney(pass));
        BigDecimal gross = booking.getGrossTotal() == null ? BigDecimal.ZERO : booking.getGrossTotal();
        booking.setBalance(BookingsUtils.normalizeMoney(gross.subtract(received)));
    }

    public void loadTotals(List<Booking> bookings) {
        for (Booking b : bookings) loadTotals(b);
    }

    public List<BookingPayment> payments(String bookingId) { return paymentRepo.findByBookingIdOrderByPaymentDateAsc(bookingId); }
    public List<BookingCost> costs(String bookingId) { return costRepo.findByBookingIdOrderByCostDateAsc(bookingId); }
    public List<BookingPassThrough> passThroughs(String bookingId) { return passThroughRepo.findByBookingId(bookingId); }

    public void deleteByBookingId(String bookingId) {
        paymentRepo.deleteByBookingId(bookingId);
        costRepo.deleteByBookingId(bookingId);
        passThroughRepo.deleteByBookingId(bookingId);
    }

    private static String trim(String v) { return v == null || v.isBlank() ? null : v.trim(); }
    private static java.time.LocalDate parseDate(String v) {
        if (v == null || v.isBlank()) return null;
        try { return java.time.LocalDate.parse(v.trim(), java.time.format.DateTimeFormatter.ofPattern("dd/MM/uuuu").withResolverStyle(java.time.format.ResolverStyle.STRICT)); }
        catch (Exception e) { return null; }
    }
}
