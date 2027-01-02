package com.leonsoft.config;

import com.leonsoft.models.Asset;
import com.leonsoft.models.AssetAttributeDefinition;
import com.leonsoft.models.AssetAttributeOption;
import com.leonsoft.models.Booking;
import com.leonsoft.models.BookingStatus;
import com.leonsoft.models.FeeRule;
import com.leonsoft.models.FinancialLine;
import com.leonsoft.repositories.AssetAttributeDefinitionRepository;
import com.leonsoft.repositories.AssetRepository;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.CategoryDefinitionRepository;
import com.leonsoft.repositories.FeeRuleRepository;
import com.leonsoft.repositories.FinancialLineRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import jakarta.annotation.PostConstruct;
import org.springframework.transaction.annotation.Transactional;

/**
 * KISS demo seed for local/dev: inserts sample assets/bookings/financial lines/fee rules
 * only when the database has no assets/bookings yet. Dates are relative to "today" so
 * dashboard/timeline show data immediately.
 */
@Component
@ConditionalOnProperty(name = "app.seed-demo-data", havingValue = "true", matchIfMissing = true)
public class DemoDataInitializer {
    private static final Logger log = LoggerFactory.getLogger(DemoDataInitializer.class);

    private final AssetRepository assetRepository;
    private final BookingRepository bookingRepository;
    private final FinancialLineRepository financialLineRepository;
    private final FeeRuleRepository feeRuleRepository;
    private final CategoryDefinitionRepository categoryRepository;
    private final AssetAttributeDefinitionRepository attributeDefinitionRepository;

    public DemoDataInitializer(AssetRepository assetRepository, BookingRepository bookingRepository,
                               FinancialLineRepository financialLineRepository, FeeRuleRepository feeRuleRepository,
                               CategoryDefinitionRepository categoryRepository,
                               AssetAttributeDefinitionRepository attributeDefinitionRepository) {
        this.assetRepository = assetRepository;
        this.bookingRepository = bookingRepository;
        this.financialLineRepository = financialLineRepository;
        this.feeRuleRepository = feeRuleRepository;
        this.categoryRepository = categoryRepository;
        this.attributeDefinitionRepository = attributeDefinitionRepository;
    }

    @PostConstruct
    @Transactional
    public void seed() {
        if (assetRepository.count() == 0 && bookingRepository.count() == 0) {
            log.info("Demo data: empty DB detected, seeding...");
            seedData();
        } else {
            log.info("Demo data: existing data found, skipping demo seed (assets={}, bookings={})",
                    assetRepository.count(), bookingRepository.count());
            ensureDefaultCategories();
            ensureDefaultAttributeDefinitions();
        }
        logSummary();
    }

    private void ensureDefaultCategories() {
        if (categoryRepository.count() > 0) return;
        log.info("No category definitions found; seeding default categories.");
        seedCategories();
    }

    private void ensureDefaultAttributeDefinitions() {
        // Seed missing defaults only (do not override existing/admin-edited definitions).
        seedAttributeDefinitions();
    }

    private void seedData() {
        LocalDate today = LocalDate.now();

        Asset apt1 = asset("room-apt1", "rooms", "APT 1", true, "Sea view apartment", 1);
        apt1.setHousekeepingStatus("CLEAN");
        apt1.setAmaNumber("00012345678");
        apt1.setTaxProfile("INDIVIDUAL_1_2");
        apt1.setClimateFeeType("APARTMENT_ROOM");
        apt1.setVatApplicable(false);
        apt1.getAttributes().put("stayover_fee_applicable", "false");

        Asset apt2 = asset("room-apt2", "rooms", "APT 2", true, "Garden apartment", 2);
        apt2.setHousekeepingStatus("DIRTY");
        apt2.setAmaNumber("00098765432");
        apt2.setTaxProfile("INDIVIDUAL_1_2");
        apt2.setClimateFeeType("APARTMENT_ROOM");
        apt2.setVatApplicable(false);
        apt2.getAttributes().put("stayover_fee_applicable", "false");

        Asset apt3 = asset("room-apt3", "rooms", "APT 3", true, "Detached house (demo compliance)", 3);
        apt3.setHousekeepingStatus("CLEAN");
        apt3.setAmaNumber("00055544433");
        apt3.setTaxProfile("INDIVIDUAL_1_2");
        apt3.setClimateFeeType("DETACHED_GT_80");
        apt3.setVatApplicable(true);
        apt3.getAttributes().put("stayover_fee_applicable", "false");

        Asset boat = asset("boat-blue", "boats", "Blue Boat", true, "Small day boat", 1);
        Asset bike = asset("bike-city", "bikes", "City Bike 1", true, "City bike", 1);
        assetRepository.saveAll(List.of(apt1, apt2, apt3, boat, bike));

        // Relative dates so dashboard shows arrivals/departures/stayovers today.
        LocalDate paidStart = today.minusDays(2);
        LocalDate paidEnd = today.plusDays(1);        // stayover, departs tomorrow
        LocalDate activeStart = today.minusDays(1);
        LocalDate activeEnd = today.plusDays(2);      // stayover
        LocalDate closedStart = today;
        LocalDate closedEnd = today.plusDays(2);      // starts today (blocking)
        LocalDate cancelledStart = today.plusDays(5);
        LocalDate cancelledEnd = today.plusDays(7);   // future cancelled
        LocalDate boatStart = today;
        LocalDate boatEnd = today.plusDays(2);        // arrives today
        LocalDate bikeStart = today.minusDays(3);
        LocalDate bikeEnd = today;                     // departs today

        // Extra demo cases: overdue balance (cash-forecast), future booking (horizon), and compliance/climate-fee variety.
        LocalDate overdueStart = today.minusDays(7);
        LocalDate overdueEnd = today.minusDays(3);    // dueDate becomes end+1 = today-2 (overdue)
        LocalDate futureStart = today.plusDays(10);
        LocalDate futureEnd = today.plusDays(13);      // dueDate end+1 = today+14 (future horizon)

        booking("b-room-paid", apt1, "Maria Papadopoulou", "bookingcom", paidStart, paidEnd, 45000, "Paid room booking (stayover)", BookingStatus.PAID, 2, "GR", "ID12345", "INV-001", "maria@example.com", "+306900001111", "BCOM-100");
        booking("b-room-active", apt1, "John Smith", "direct", activeStart, activeEnd, 80000, "Active room booking (balance due)", BookingStatus.ACTIVE, 3, "GB", "PASS-UK-22", "INV-002", "john@example.com", "+447700900123", null);
        booking("b-room-closed", apt2, "Owner Block", "direct", closedStart, closedEnd, 30000, "Closed/blocking booking", BookingStatus.CLOSED, 1, "GR", null, null, null, null, null);
        booking("b-room-cancelled", apt2, "Cancelled Guest", "abnb", cancelledStart, cancelledEnd, 60000, "Cancelled booking (should not block)", BookingStatus.CANCELLED, 2, "DE", null, null, "cancel@example.com", null, "ABNB-999");
        booking("b-room-overdue", apt2, "Elena Georgiou", "direct", overdueStart, overdueEnd, 36000, "Overdue balance demo (compliance/climate fee)", BookingStatus.ACTIVE, 2, "CY", "CY-7788", "INV-003", "elena@example.com", "+35799111222", null);
        booking("b-room-future", apt3, "Thomas Muller", "bookingcom", futureStart, futureEnd, 72000, "Future booking demo (cash forecast horizon)", BookingStatus.ACTIVE, 4, "DE", "DE-4455", "INV-004", "thomas@example.com", "+491701234567", "BCOM-200");
        booking("b-boat-active", boat, "Nikos Boat", "walkin", boatStart, boatEnd, 24000, "Boat rental (arrives today)", BookingStatus.ACTIVE, 4, "GR", null, null, "nikos@example.com", "+306900002222", null);
        booking("b-bike-paid", bike, "Anna Bike", "direct", bikeStart, bikeEnd, 6000, "Bike rental (departs today)", BookingStatus.PAID, 1, "IT", null, null, "anna@example.com", null, null);

        line("p1", "room-apt1", "rooms", "b-room-paid", FinancialLine.PAYMENT, paidStart, 45000, null, null, "Bank transfer", "Full payment", null);
        line("c1", "room-apt1", "rooms", "b-room-paid", FinancialLine.COST, paidStart, 4500, "COMMISSION", null, null, "Booking.com commission", null);
        line("pt1", "room-apt1", "rooms", "b-room-paid", FinancialLine.PASSTHROUGH, paidStart, 2400, "CLIMATE_FEE", "Climate fee", null, "Climate fee", "rule-climate-apt");
        line("p2", "room-apt1", "rooms", "b-room-active", FinancialLine.PAYMENT, activeStart, 30000, null, null, "Cash", "Deposit", null);
        line("p2b", "room-apt1", "rooms", "b-room-active", FinancialLine.PAYMENT, activeStart.plusDays(1), 10000, null, null, "Card", "Second payment (installment)", null);
        line("c2", "room-apt1", "rooms", "b-room-active", FinancialLine.COST, activeStart, 2000, "CLEANING", null, null, "Cleaning", null);
        line("pt2", "room-apt1", "rooms", "b-room-active", FinancialLine.PASSTHROUGH, activeStart, 3200, "CLIMATE_FEE", "Climate fee", null, "Climate fee", "rule-climate-apt");
        line("p3", "boat-blue", "boats", "b-boat-active", FinancialLine.PAYMENT, boatStart, 10000, null, null, "Cash", "Deposit", null);
        line("c3", "boat-blue", "boats", "b-boat-active", FinancialLine.COST, boatStart, 1500, "MAINTENANCE", null, null, "Fuel/check", null);
        line("pt3", "boat-blue", "boats", "b-boat-active", FinancialLine.PASSTHROUGH, boatStart, 1200, "HARBOR_FEE", "Harbor fee", null, "Local harbor fee", null);
        line("p4", "bike-city", "bikes", "b-bike-paid", FinancialLine.PAYMENT, bikeStart, 6000, null, null, "Card", "Paid in full", null);
        line("c4", "bike-city", "bikes", "b-bike-paid", FinancialLine.COST, bikeStart, 300, "MAINTENANCE", null, null, "Service", null);
        // Overdue room booking (past due date, balance due) + climate fee pass-through for compliance reports.
        line("p5", "room-apt2", "rooms", "b-room-overdue", FinancialLine.PAYMENT, overdueStart, 10000, null, null, "Cash", "Partial payment", null);
        line("pt5", "room-apt2", "rooms", "b-room-overdue", FinancialLine.PASSTHROUGH, overdueStart, 3200, "CLIMATE_FEE", "Climate fee", null, "Climate fee (compliance demo)", "rule-climate-apt");
        line("c5", "room-apt2", "rooms", "b-room-overdue", FinancialLine.COST, overdueStart, 2000, "CLEANING", null, null, "Cleaning", null);

        // Future room booking (upcoming expected cash-in) + detached-house climate fee rule coverage.
        line("p6", "room-apt3", "rooms", "b-room-future", FinancialLine.PAYMENT, today.minusDays(1), 20000, null, null, "Bank transfer", "Advance deposit", null);
        line("pt6", "room-apt3", "rooms", "b-room-future", FinancialLine.PASSTHROUGH, today.minusDays(1), 4500, "CLIMATE_FEE", "Climate fee", null, "Climate fee (detached >80 sqm)", "rule-climate-det-large");
        line("c6", "room-apt3", "rooms", "b-room-future", FinancialLine.COST, today.minusDays(1), 3000, "COMMISSION", null, null, "Platform commission", null);

        line("e1", "room-apt1", "rooms", null, FinancialLine.EXPENSE, today.minusDays(1), 3500, "UTILITIES", null, "ACME Power", "Electricity bill", null);
        line("e2", "room-apt1", "rooms", "b-room-active", FinancialLine.EXPENSE, today, 1200, "SUPPLIES", null, "Market", "Welcome supplies", null);
        line("e3", "room-apt3", "rooms", null, FinancialLine.EXPENSE, today.minusDays(2), 5000, "MAINTENANCE", null, "Local plumber", "Minor repair (demo)", null);

        rule("rule-climate-apt", "Climate fee", "CLIMATE_FEE", "rooms", null, "climate_fee_type", "APARTMENT_ROOM", "04-01", "10-31", "PER_NIGHT", 800, 1);
        rule("rule-climate-det-small", "Climate fee", "CLIMATE_FEE", "rooms", null, "climate_fee_type", "DETACHED_LT_80", "04-01", "10-31", "PER_NIGHT", 800, 2);
        rule("rule-climate-det-large", "Climate fee", "CLIMATE_FEE", "rooms", null, "climate_fee_type", "DETACHED_GT_80", "04-01", "10-31", "PER_NIGHT", 1500, 3);
        rule("rule-boat-harbor", "Harbor fee", "HARBOR_FEE", "boats", null, null, null, null, null, "FLAT", 1200, 10);
        rule("rule-global-env", "Environmental fee", "ENV_FEE", null, null, null, null, null, null, "FLAT", 300, 20); // global (all asset types)
        rule("rule-boat-blue-cleaning", "Boat prep/cleaning", "CLEANING", "boats", "boat-blue", null, null, null, null, "FLAT", 1500, 11); // specific asset

        // --- Calculation examples (plethora) ---
        ruleEx("rule-room-cleaning-flat", "Room cleaning fee", "CLEANING", "rooms", null, null, null, null, null,
                "FLAT", "FIXED", 2500, 30, "COST", null, null, null, null, null);
        ruleEx("rule-commission-gross-pct", "Platform commission (gross %)", "COMMISSION", "rooms", null, null, null, null, null,
                "FLAT", "PERCENT_GROSS", 1500, 40, "COST", null, null, null, null, null); // 15% of gross
        ruleEx("rule-net-commission-pct", "Net commission example (%)", "COMMISSION", "boats", null, null, null, null, null,
                "FLAT", "PERCENT_NET", 1000, 41, "COST", null, null, null, null, null); // 10% of (gross-costs)
        ruleEx("rule-city-tax-per-guest-night", "City tax (per guest/night)", "CITY_TAX", "rooms", null, null, null, null, null,
                "PER_GUEST_PER_NIGHT", "FIXED", 200, 50, "PASSTHROUGH", null, null, null, null, null); // 2.00 * guests * nights
        ruleEx("rule-guest-fee", "Extra guest fee (per guest)", "OTHER_PASSTHROUGH", "rooms", null, null, null, null, null,
                "PER_GUEST", "FIXED", 500, 51, "PASSTHROUGH", null, null, null, null, null); // 5.00 * guests
        ruleEx("rule-vat-gross-pct", "VAT on gross (example %)", "VAT", "rooms", null, null, null, null, null,
                "FLAT", "PERCENT_GROSS", 1300, 60, "PASSTHROUGH", null, null, null, null, null); // 13% of gross
        ruleEx("rule-seasonal-env", "Seasonal environmental fee", "ENV_FEE", null, null, null, null, "06-01", "09-30",
                "PER_NIGHT", "FIXED", 150, 70, "PASSTHROUGH", null, null, null, null, null); // global, seasonal
        ruleEx("rule-validity-future", "Future rule (validity window)", "OTHER_PASSTHROUGH", "rooms", null, null, null, null, null,
                "FLAT", "FIXED", 100, 80, "PASSTHROUGH", today.plusYears(1), today.plusYears(2), "demo-validity", 10, null); // not effective now
        ruleEx("rule-exclusive-low", "Exclusive group example (low)", "OTHER_PASSTHROUGH", "boats", null, null, null, null, null,
                "FLAT", "FIXED", 500, 90, "PASSTHROUGH", null, null, "boat-exclusive", 1, null);
        ruleEx("rule-exclusive-high", "Exclusive group example (winner)", "OTHER_PASSTHROUGH", "boats", null, null, null, null, null,
                "FLAT", "FIXED", 700, 91, "PASSTHROUGH", null, null, "boat-exclusive", 10, null); // higher priority wins
        ruleEx("rule-conditions-json", "Condition JSON example (rooms, VAT applicable=yes)", "VAT", "rooms", null, null, null, null, null,
                "FLAT", "PERCENT_GROSS", 500, 100, "PASSTHROUGH", null, null, null, null, "[{\"key\":\"vat_applicable\",\"value\":\"true\"}]"); // AND conditions JSON

        seedCategories();
        seedAttributeDefinitions();
    }

    private void seedAttributeDefinitions() {
        List<AssetAttributeDefinition> defs = List.of(
            // Global (inherited by all asset types)
            attrDef("vat_applicable", null, "VAT applicable", "boolean", false, true, "no", 10,
                    List.of(opt("no", "No", 1), opt("yes", "Yes", 2))),
            attrDef("owner", null, "Owner", "text", false, true, null, 20, List.of()),
            attrDef("location_area", null, "Location / area", "text", false, true, null, 30, List.of()),
            attrDef("internal_code", null, "Internal code", "text", false, true, null, 40, List.of()),
            // Rooms-specific
            attrDef("housekeeping_status", "rooms", "Housekeeping status", "select", false, true, "CLEAN", 1,
                    List.of(opt("CLEAN", "Clean", 1), opt("DIRTY", "Dirty", 2))),
            attrDef("ama_number", "rooms", "AMA number", "text", false, true, null, 2, List.of()),
            attrDef("tax_profile", "rooms", "Tax profile", "select", false, true, "INDIVIDUAL_1_2", 3,
                    List.of(opt("INDIVIDUAL_1_2", "Individual 1-2 properties", 1), opt("BUSINESS_3PLUS_OR_COMPANY", "Business 3+ / company", 2))),
            attrDef("climate_fee_type", "rooms", "Climate fee type", "select", false, true, "APARTMENT_ROOM", 4,
                    List.of(opt("APARTMENT_ROOM", "Apartment / room", 1), opt("DETACHED_LT_80", "Detached house <= 80 sqm", 2), opt("DETACHED_GT_80", "Detached house > 80 sqm", 3))),
            attrDef("stayover_fee_applicable", "rooms", "Stayover fee applicable", "boolean", false, true, "no", 6,
                    List.of(opt("no", "No", 1), opt("yes", "Yes", 2)))
        );
        for (AssetAttributeDefinition d : defs) {
            if (!attributeDefinitionRepository.existsById(d.getId())) {
                attributeDefinitionRepository.save(d);
            }
        }
    }

    private AssetAttributeDefinition attrDef(String id, String assetType, String label, String fieldType,
                                             boolean required, boolean active, String defaultValue, Integer displayOrder,
                                             List<AssetAttributeOption> options) {
        AssetAttributeDefinition d = new AssetAttributeDefinition();
        d.setId(id); d.setAssetType(assetType); d.setLabel(label); d.setFieldType(fieldType);
        d.setRequired(required); d.setActive(active); d.setDefaultValue(defaultValue); d.setDisplayOrder(displayOrder);
        d.setOptions(new java.util.ArrayList<>(options));
        return d;
    }
    private AssetAttributeOption opt(String id, String label, Integer order) { return new AssetAttributeOption(id, label, order); }

    private void logSummary() {
        LocalDate today = LocalDate.now();
        log.info("Demo data summary (today={}): assets={}, bookings={}, financial_lines={}, fee_rules={}",
                today, assetRepository.count(), bookingRepository.count(), financialLineRepository.count(), feeRuleRepository.count());
        for (Asset a : assetRepository.findAllOrderedForDisplay()) {
            log.info("  asset: {} [{}] active={} id={}", a.getName(), a.getAssetType(), a.isActive(), a.getId());
        }
        for (Booking b : bookingRepository.findAllByOrderByStartDateAsc()) {
            log.info("  booking: {} [{}] {} {}->{} ({} nights) id={}", b.getName(), b.getAssetType(), b.getStatus(),
                    b.getStartDate(), b.getEndDate(), b.getNumOfNights(), b.getId());
        }
    }

    private Asset asset(String id, String type, String name, boolean active, String notes, Integer order) {
        Asset a = new Asset();
        a.setId(id);
        a.setAssetType(type);
        a.setName(name);
        a.setActive(active);
        a.setNotes(notes);
        a.setDisplayOrder(order);
        return a;
    }

    private void booking(String id, Asset asset, String name, String agency, LocalDate start, LocalDate end,
                         long grossCents, String extra, BookingStatus status, int guests, String country,
                         String identification, String invoice, String email, String tel, String platform) {
        Booking b = new Booking();
        b.setId(id);
        b.setAssetId(asset.getId());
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
        b.setTel(tel);
        b.setExtraInfo(extra);
        b.setPlatformReservationId(platform);
        b.setCustomerTypeId("NORMAL");
        bookingRepository.save(b);
    }

    private void line(String id, String assetId, String assetType, String bookingId, String kind, LocalDate date,
                      long amountCents, String category, String name, String method, String note, String sourceRuleId) {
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

    private void rule(String id, String name, String category, String assetType, String assetId, String attrKey, String attrValue,
                      String seasonStart, String seasonEnd, String unit, long amountCents, int order) {
        ruleEx(id, name, category, assetType, assetId, attrKey, attrValue, seasonStart, seasonEnd, unit, "FIXED", amountCents, order,
                "PASSTHROUGH", null, null, null, null, null);
    }

    private void ruleEx(String id, String name, String category, String assetType, String assetId, String attrKey, String attrValue,
                        String seasonStart, String seasonEnd, String unit, String valueType, long amountOrPercentCents, int order,
                        String lineKind, LocalDate validFrom, LocalDate validTo, String exclusiveGroup, Integer priority, String conditionsJson) {
        FeeRule r = new FeeRule();
        r.setId(id);
        r.setName(name);
        r.setCategory(category);
        r.setActive(true);
        r.setAppliesToAssetType(assetType);
        r.setAppliesToAssetId(assetId);
        r.setAppliesToAttributeKey(attrKey);
        r.setAppliesToAttributeValue(attrValue);
        r.setSeasonStartMmdd(seasonStart);
        r.setSeasonEndMmdd(seasonEnd);
        r.setUnit(unit);
        r.setValueType(valueType);
        r.setValue(cents(amountOrPercentCents));
        r.setDisplayOrder(order);
        r.setLineKind(lineKind);
        r.setValidFrom(validFrom);
        r.setValidTo(validTo);
        r.setExclusiveGroup(exclusiveGroup);
        r.setPriority(priority);
        r.setConditionsJson(conditionsJson);
        feeRuleRepository.save(r);
    }

    private void seedCategories() {
        // Booking cost categories
        cat("COMMISSION", "BOOKING_COST", "Commission/Platform", "💻", null, 1);
        cat("CLEANING", "BOOKING_COST", "Cleaning", "🧹", null, 2);
        cat("EXTRA_CLEANING", "BOOKING_COST", "Extra cleaning", "🧽", null, 3);
        cat("LAUNDRY", "BOOKING_COST", "Laundry", "🧺", null, 4);
        cat("SUPPLIES_COST", "BOOKING_COST", "Supplies", "🧴", null, 5);
        cat("MAINTENANCE_COST", "BOOKING_COST", "Maintenance / Repairs", "🔧", null, 6);
        cat("UTILITIES_COST", "BOOKING_COST", "Utilities", "💡", null, 7);
        cat("PLATFORM_FEE", "BOOKING_COST", "Platform fee", "💻", null, 8);
        cat("OTHER_COST", "BOOKING_COST", "Other", "📦", null, 99);
        // Pass-through categories (asset-connected)
        cat("CLIMATE_FEE", "PASSTHROUGH", "Climate fee", "🌿", "rooms", 1);
        cat("CITY_TAX", "PASSTHROUGH", "City tax", "🏙️", null, 2);
        cat("TOURISM_TAX", "PASSTHROUGH", "Tourism tax", "🧳", null, 3);
        cat("HARBOR_FEE", "PASSTHROUGH", "Harbor fee", "⚓", "boats", 4);
        cat("ENV_FEE", "PASSTHROUGH", "Environmental fee", "♻️", null, 5);
        cat("VAT", "PASSTHROUGH", "VAT", "🧾", null, 6);
        cat("OTHER_PASSTHROUGH", "PASSTHROUGH", "Other pass-through", "📦", null, 99);
        // Expense categories
        cat("UTILITIES", "EXPENSE", "Utilities", "💡", null, 1);
        cat("MAINTENANCE", "EXPENSE", "Maintenance / Repairs", "🔧", null, 2);
        cat("SUPPLIES", "EXPENSE", "Supplies", "🧴", null, 3);
        cat("TAXES", "EXPENSE", "Taxes", "🧾", null, 4);
        cat("INSURANCE", "EXPENSE", "Insurance", "🛡️", null, 5);
        cat("OTHER_EXPENSE", "EXPENSE", "Other", "📦", null, 99);
    }

    private void cat(String id, String kind, String label, String icon, String assetType, int order) {
        com.leonsoft.models.CategoryDefinition c = new com.leonsoft.models.CategoryDefinition();
        c.setId(id);
        c.setKind(kind);
        c.setLabel(label);
        c.setIcon(icon);
        c.setAppliesToAssetType(assetType);
        c.setActive(true);
        c.setDisplayOrder(order);
        categoryRepository.save(c);
    }

    private static BigDecimal cents(long cents) {
        return BigDecimal.valueOf(cents, 2);
    }
}
