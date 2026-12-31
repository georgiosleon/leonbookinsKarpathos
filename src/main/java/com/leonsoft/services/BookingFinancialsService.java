package com.leonsoft.services;

import com.leonsoft.api.CostRequest;
import com.leonsoft.api.PassthroughRequest;
import com.leonsoft.api.PaymentRequest;
import com.leonsoft.api.BookingRequest;
import com.leonsoft.models.Booking;
import com.leonsoft.models.Cost;
import com.leonsoft.models.Passthrough;
import com.leonsoft.models.Payment;
import com.leonsoft.repositories.CostRepository;
import com.leonsoft.repositories.PassthroughRepository;
import com.leonsoft.repositories.PaymentRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class BookingFinancialsService {
    private final PaymentRepository paymentRepo;
    private final CostRepository costRepo;
    private final PassthroughRepository passThroughRepo;

    public BookingFinancialsService(PaymentRepository paymentRepo, CostRepository costRepo, PassthroughRepository passThroughRepo) {
        this.paymentRepo = paymentRepo;
        this.costRepo = costRepo;
        this.passThroughRepo = passThroughRepo;
    }

    public void replaceLines(String bookingId, BookingRequest request) {
        paymentRepo.deleteByBookingId(bookingId);
        costRepo.deleteByBookingId(bookingId);
        passThroughRepo.deleteByBookingId(bookingId);

        for (PaymentRequest r : request.payments()) {
            Payment p = new Payment();
            p.setId(UUID.randomUUID().toString());
            p.setBookingId(bookingId);
            p.setPaymentDate(parseDate(r.paymentDate()));
            p.setAmount(BookingsUtils.normalizeMoney(r.amount()));
            p.setMethod(trim(r.method()));
            p.setNote(trim(r.note()));
            paymentRepo.save(p);
        }
        for (CostRequest r : request.costs()) {
            Cost c = new Cost();
            c.setId(UUID.randomUUID().toString());
            c.setBookingId(bookingId);
            c.setCostDate(parseDate(r.costDate()));
            c.setCategory(trim(r.category()));
            c.setAmount(BookingsUtils.normalizeMoney(r.amount()));
            c.setNote(trim(r.note()));
            costRepo.save(c);
        }
        for (PassthroughRequest r : request.passThroughs()) {
            Passthrough p = new Passthrough();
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
                .map(Payment::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal costs = costRepo.findByBookingIdOrderByCostDateAsc(booking.getId()).stream()
                .map(Cost::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal pass = passThroughRepo.findByBookingId(booking.getId()).stream()
                .map(Passthrough::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        booking.setReceivedTotal(BookingsUtils.normalizeMoney(received));
        booking.setCostsTotal(BookingsUtils.normalizeMoney(costs));
        booking.setPassThroughTotal(BookingsUtils.normalizeMoney(pass));
        BigDecimal gross = booking.getGrossTotal() == null ? BigDecimal.ZERO : booking.getGrossTotal();
        booking.setBalance(BookingsUtils.normalizeMoney(gross.subtract(received)));
    }

    public void loadTotals(List<Booking> bookings) {
        for (Booking b : bookings) loadTotals(b);
    }

    public List<Payment> payments(String bookingId) { return paymentRepo.findByBookingIdOrderByPaymentDateAsc(bookingId); }
    public List<Cost> costs(String bookingId) { return costRepo.findByBookingIdOrderByCostDateAsc(bookingId); }
    public List<Passthrough> passThroughs(String bookingId) { return passThroughRepo.findByBookingId(bookingId); }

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
