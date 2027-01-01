package com.leonsoft.config;

import com.leonsoft.models.*;
import com.leonsoft.repositories.AssetRepository;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.FinancialLineRepository;
import jakarta.annotation.PostConstruct;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@ConditionalOnProperty(name = "app.seed-demo-data", havingValue = "true")
public class ComplianceDemoDataSeeder {
    private static final Logger log = LoggerFactory.getLogger(ComplianceDemoDataSeeder.class);
    private final BookingRepository bookingRepository;
    private final AssetRepository assetRepository;
    private final FinancialLineRepository financialLineRepository;

    public ComplianceDemoDataSeeder(BookingRepository bookingRepository, AssetRepository assetRepository, FinancialLineRepository financialLineRepository) {
        this.bookingRepository = bookingRepository;
        this.assetRepository = assetRepository;
        this.financialLineRepository = financialLineRepository;
    }

    @PostConstruct
    @Transactional
    public void seed() {
        if (!bookingRepository.existsById("demo-comp-str-1")) {
            seedBooking("demo-comp-str-1", "room-apt1", "Compliance Guest A", "bookingcom", ymDay(0, 20), ymDay(0, 23),
                    30000, "Demo STR departure in current month", BookingStatus.PAID, 2, "DE", "DE1234567", "INV-COMP-001",
                    "compa@example.com", "+49170000001", "BCOM-COMP-1");
            seedLine("demo-comp-str-1-pay", "room-apt1", "rooms", "demo-comp-str-1", FinancialLine.PAYMENT, ymDay(0, 20), 30000, null, null, "Card", "Paid", null);
            seedLine("demo-comp-str-1-fee", "room-apt1", "rooms", "demo-comp-str-1", FinancialLine.PASSTHROUGH, ymDay(0, 20), 2400, "CLIMATE_FEE", "Climate fee", null, "Climate fee", "rule-climate-apt");
        }
        if (!bookingRepository.existsById("demo-comp-str-2")) {
            seedBooking("demo-comp-str-2", "room-apt2", "Compliance Guest B", "direct", ymDay(0, 24), ymDay(0, 27),
                    52000, "Demo STR departure in current month", BookingStatus.ACTIVE, 3, "US", "US-PASS-8899", "INV-COMP-002",
                    "compb@example.com", "+12025550123", "DIR-COMP-2");
            seedLine("demo-comp-str-2-pay", "room-apt2", "rooms", "demo-comp-str-2", FinancialLine.PAYMENT, ymDay(0, 24), 20000, null, null, "Bank transfer", "Deposit", null);
            seedLine("demo-comp-str-2-fee", "room-apt2", "rooms", "demo-comp-str-2", FinancialLine.PASSTHROUGH, ymDay(0, 24), 3200, "CLIMATE_FEE", "Climate fee", null, "Climate fee", "rule-climate-det-small");
        }
        log.info("Compliance demo data ensured (current month: {})", YearMonth.now());
    }

    private static LocalDate ymDay(int monthOffset, int day) {
        YearMonth ym = YearMonth.now().plusMonths(monthOffset);
        int d = Math.min(day, ym.lengthOfMonth());
        return ym.atDay(d);
    }

    private void seedBooking(String id, String assetId, String name, String agency, LocalDate start, LocalDate end,
                             long grossCents, String notes, BookingStatus status, int guests, String country, String identification,
                             String invoice, String email, String phone, String platformReservationId) {
        if (bookingRepository.existsById(id)) return;
        Asset asset = assetRepository.findById(assetId).orElse(null);
        if (asset == null) return; // only when demo assets exist
        Booking b = new Booking();
        b.setId(id);
        b.setAssetId(assetId);
        b.setAssetType(asset.getAssetType());
        b.setName(name);
        b.setAgency(agency);
        b.setStartDate(start);
        b.setEndDate(end);
        b.setNumOfNights((int) (end.toEpochDay() - start.toEpochDay()));
        b.setGrossTotal(cents(grossCents));
        b.setDueDate(end.plusDays(1));
        b.setStatus(status);
        b.setNumOfGuests(guests);
        b.setCountry(country);
        b.setIdentification(identification);
        b.setInvoiceNumber(invoice);
        b.setEmail(email);
        b.setTel(phone);
        b.setExtraInfo(notes);
        b.setPlatformReservationId(platformReservationId);
        b.setCustomerTypeId("NORMAL");
        bookingRepository.save(b);
    }

    private void seedLine(String id, String assetId, String assetType, String bookingId, String kind, LocalDate date,
                          long amountCents, String category, String name, String method, String note, String sourceRuleId) {
        if (financialLineRepository.existsById(id)) return;
        FinancialLine l = new FinancialLine();
        l.setId(id);
        l.setAssetId(assetId);
        l.setAssetType(assetType);
        l.setBookingId(bookingId);
        l.setKind(kind);
        l.setLineDate(date);
        l.setAmount(cents(amountCents));
        l.setCategory(category);
        l.setName(name);
        l.setMethod(method);
        l.setNote(note);
        l.setSourceRuleId(sourceRuleId);
        financialLineRepository.save(l);
    }

    private static BigDecimal cents(long cents) { return BigDecimal.valueOf(cents, 2); }
}
