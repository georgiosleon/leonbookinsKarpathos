package com.leonsoft.api;

import com.leonsoft.models.Booking;
import com.leonsoft.models.BookingCost;
import com.leonsoft.models.BookingPassThrough;
import com.leonsoft.models.Expense;
import com.leonsoft.models.ExpenseCategoryOption;
import com.leonsoft.models.Room;
import com.leonsoft.repositories.BookingCostRepository;
import com.leonsoft.repositories.BookingPassThroughRepository;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.repositories.ExpenseRepository;
import com.leonsoft.repositories.RoomRepository;
import com.leonsoft.services.BookingsUtils;
import org.springframework.beans.factory.annotation.Autowired;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/financial-reports")
public class FinancialReportsController {
    private final BookingRepository bookingRepository;
    private final RoomRepository roomRepository;
    private final ExpenseRepository expenseRepository;
    private final com.leonsoft.services.ClimateFeeRateService climateFeeRateService;

    private final com.leonsoft.services.BookingFinancialsService financialsService;
    private final BookingPassThroughRepository passThroughRepository;
    private final BookingCostRepository costRepository;

    // Kept for unit tests that stub transient totals directly.
    public FinancialReportsController(BookingRepository bookingRepository, RoomRepository roomRepository, ExpenseRepository expenseRepository,
                                      com.leonsoft.services.ClimateFeeRateService climateFeeRateService, com.leonsoft.services.BookingFinancialsService financialsService) {
        this(bookingRepository, roomRepository, expenseRepository, climateFeeRateService, financialsService, null, null);
    }

    @Autowired
    public FinancialReportsController(BookingRepository bookingRepository, RoomRepository roomRepository, ExpenseRepository expenseRepository,
                                      com.leonsoft.services.ClimateFeeRateService climateFeeRateService, com.leonsoft.services.BookingFinancialsService financialsService,
                                      BookingPassThroughRepository passThroughRepository, BookingCostRepository costRepository) {
        this.bookingRepository = bookingRepository;
        this.roomRepository = roomRepository;
        this.expenseRepository = expenseRepository;
        this.climateFeeRateService = climateFeeRateService;
        this.financialsService = financialsService;
        this.passThroughRepository = passThroughRepository;
        this.costRepository = costRepository;
    }

    public record ProfitRow(String propertyId, String propertyName, long bookings, long nights, BigDecimal grossRent, BigDecimal commission,
                            BigDecimal climateFeePassThrough, BigDecimal otherPassThroughs, BigDecimal passThroughTotal,
                            BigDecimal ownerExpenses, BigDecimal netBeforeOwnerTax, BigDecimal received, BigDecimal balance) {}
    public record ExpenseCategoryTotal(String categoryId, String categoryName, BigDecimal amount) {}
    public record ProfitChecks(BigDecimal climateFeeExpected, BigDecimal climateFeeCollected, BigDecimal climateFeeDifference,
                               BigDecimal climateFeeReportTotal, String climateFeeReportMonth,
                               long duplicateLinkedExpenses, BigDecimal duplicateLinkedExpensesAmount) {}
    public record ProfitReport(BigDecimal grossRent, BigDecimal commission, BigDecimal climateFeePassThrough,
                               BigDecimal otherPassThroughs, BigDecimal passThroughTotal, BigDecimal ownerExpenses,
                               BigDecimal netBeforeOwnerTax, BigDecimal received, BigDecimal balance, List<ProfitRow> rows,
                               List<ExpenseCategoryTotal> expensesByCategory, ProfitChecks checks) {}

    @GetMapping(path = "/profit", produces = MediaType.APPLICATION_JSON_VALUE)
    public ProfitReport profit(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                               @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                               @RequestParam(required = false) String propertyId) {
        List<Booking> bookings = bookingRepository.findAllByOrderByStartDateAsc();
        // receivedTotal/costsTotal/passThroughTotal/balance are transient and only
        // populated via the financial lines tables.
        financialsService.loadTotals(bookings);
        List<Booking> inPeriod = bookings.stream()
                .filter(b -> b.getStartDate() != null && !b.getStartDate().isBefore(from) && !b.getStartDate().isAfter(to))
                .filter(b -> b.getStatus() == null || com.leonsoft.models.BookingStatus.isBookable(b.getStatus()))
                .filter(b -> propertyId == null || propertyId.isBlank() || propertyId.equals(b.getRoomId()))
                .toList();
        List<Expense> expenses = expenseRepository.findByExpenseDateBetweenOrderByExpenseDateDesc(from, to).stream()
                .filter(e -> propertyId == null || propertyId.isBlank() || propertyId.equals(e.getPropertyId()))
                .toList();
        Map<String, Room> rooms = roomRepository.findAllOrderedForDisplay().stream().collect(Collectors.toMap(Room::getId, r -> r, (a,b)->a));
        Map<String, List<Booking>> byProp = inPeriod.stream().collect(Collectors.groupingBy(Booking::getRoomId));
        Map<String, List<Expense>> expByProp = expenses.stream().collect(Collectors.groupingBy(Expense::getPropertyId));
        Set<String> propIds = new TreeSet<>();
        propIds.addAll(byProp.keySet());
        propIds.addAll(expByProp.keySet());
        if (propertyId != null && !propertyId.isBlank()) { propIds.clear(); propIds.add(propertyId); }

        // Split pass-through lines into statutory climate fee vs other collected/remitted items.
        // Without line details (legacy tests), treat the transient total as climate fee.
        Map<String, BigDecimal[]> passSplit = new HashMap<>();
        if (passThroughRepository != null) {
            for (Booking b : inPeriod) {
                BigDecimal climate = BigDecimal.ZERO;
                BigDecimal other = BigDecimal.ZERO;
                for (BookingPassThrough line : passThroughRepository.findByBookingId(b.getId())) {
                    BigDecimal amount = line.getAmount() == null ? BigDecimal.ZERO : line.getAmount();
                    String name = line.getName() == null ? "" : line.getName().trim();
                    if ("Climate fee".equalsIgnoreCase(name)) climate = climate.add(amount);
                    else other = other.add(amount);
                }
                passSplit.put(b.getId(), new BigDecimal[]{BookingsUtils.normalizeMoney(climate), BookingsUtils.normalizeMoney(other)});
            }
        }

        List<ProfitRow> rows = new ArrayList<>();
        for (String pid : propIds) {
            List<Booking> bs = byProp.getOrDefault(pid, List.of());
            List<Expense> es = expByProp.getOrDefault(pid, List.of());
            BigDecimal gross = sumBookings(bs, Booking::getGrossTotal);
            BigDecimal commission = sumBookings(bs, Booking::getCostsTotal);
            BigDecimal climate = sumBookings(bs, b -> {
                BigDecimal[] split = passSplit.get(b.getId());
                return split == null ? BookingsUtils.normalizeMoney(b.getPassThroughTotal()) : split[0];
            });
            BigDecimal otherPass = sumBookings(bs, b -> {
                BigDecimal[] split = passSplit.get(b.getId());
                return split == null ? BigDecimal.ZERO : split[1];
            });
            BigDecimal passThroughTotal = BookingsUtils.normalizeMoney(climate.add(otherPass));
            BigDecimal ownerExpenses = sumExp(es);
            BigDecimal net = BookingsUtils.normalizeMoney(gross.subtract(passThroughTotal).subtract(commission).subtract(ownerExpenses));
            BigDecimal received = sumBookings(bs, Booking::getReceivedTotal);
            BigDecimal balance = sumBookings(bs, Booking::getBalance);
            String name = rooms.containsKey(pid) ? rooms.get(pid).getName() : pid;
            long nights = bs.stream().mapToLong(b -> b.getNumOfNights() == null ? 0 : b.getNumOfNights()).sum();
            rows.add(new ProfitRow(pid, name, bs.size(), nights, gross, commission, climate, otherPass, passThroughTotal, ownerExpenses, net, received, balance));
        }
        Map<String, BigDecimal> expByCat = new LinkedHashMap<>();
        for (Expense e : expenses) {
            String key = ExpenseCategoryOption.normalizedId(e.getCategoryId());
            if (key == null) key = "__uncategorized__";
            expByCat.merge(key, e.getAmount() == null ? BigDecimal.ZERO : e.getAmount(), BigDecimal::add);
        }
        List<ExpenseCategoryTotal> expensesByCategory = expByCat.entrySet().stream()
                .map(entry -> new ExpenseCategoryTotal(
                        "__uncategorized__".equals(entry.getKey()) ? null : entry.getKey(),
                        "__uncategorized__".equals(entry.getKey()) ? "Uncategorized" : ExpenseCategoryOption.labelFor(entry.getKey()),
                        BookingsUtils.normalizeMoney(entry.getValue())))
                .sorted((a,b) -> b.amount().compareTo(a.amount()))
                .toList();
        BigDecimal climateExpected = BigDecimal.ZERO;
        LocalDate periodEndExclusive = to.plusDays(1);
        for (Booking b : inPeriod) {
            LocalDate nightStart = b.getStartDate().isBefore(from) ? from : b.getStartDate();
            LocalDate nightEnd = b.getEndDate().isBefore(periodEndExclusive) ? b.getEndDate() : periodEndExclusive;
            Room room = rooms.get(b.getRoomId());
            String type = room == null ? null : room.getClimateFeeType();
            for (LocalDate d = nightStart; d.isBefore(nightEnd); d = d.plusDays(1)) {
                climateExpected = climateExpected.add(safeNightlyRate(type, d));
            }
        }
        climateExpected = BookingsUtils.normalizeMoney(climateExpected);
        BigDecimal climateCollected = sumRows(rows, ProfitRow::climateFeePassThrough);
        BigDecimal climateDifference = BookingsUtils.normalizeMoney(climateCollected.subtract(climateExpected));

        long duplicateCount = 0;
        BigDecimal duplicateAmount = BigDecimal.ZERO;
        if (costRepository != null) {
            Map<String, List<BookingCost>> costsByBooking = new HashMap<>();
            for (Expense e : expenses) {
                if (e.getBookingId() == null || e.getBookingId().isBlank()) continue;
                Set<String> equivalents = ExpenseCategoryOption.equivalentCostCategories(e.getCategoryId());
                if (equivalents.isEmpty()) continue;
                List<BookingCost> costs = costsByBooking.computeIfAbsent(e.getBookingId(), id -> costRepository.findByBookingIdOrderByCostDateAsc(id));
                boolean matches = costs.stream().anyMatch(c -> equivalents.contains(ExpenseCategoryOption.normalizedId(c.getCategory())));
                if (matches) {
                    duplicateCount++;
                    duplicateAmount = duplicateAmount.add(e.getAmount() == null ? BigDecimal.ZERO : e.getAmount());
                }
            }
        }
        String climateReportMonth = null;
        BigDecimal climateReportTotal = null;
        if (from.getYear() == to.getYear() && from.getMonth() == to.getMonth()
                && from.getDayOfMonth() == 1 && to.getDayOfMonth() == to.lengthOfMonth()) {
            YearMonth ym = YearMonth.from(from);
            climateReportMonth = ym.toString();
            climateReportTotal = climateFee(ym, propertyId).totalFee();
        }
        ProfitChecks checks = new ProfitChecks(climateExpected, climateCollected, climateDifference, climateReportTotal,
                climateReportMonth, duplicateCount, BookingsUtils.normalizeMoney(duplicateAmount));
        return new ProfitReport(sumRows(rows, ProfitRow::grossRent), sumRows(rows, ProfitRow::commission), climateCollected,
                sumRows(rows, ProfitRow::otherPassThroughs), sumRows(rows, ProfitRow::passThroughTotal),
                sumRows(rows, ProfitRow::ownerExpenses), sumRows(rows, ProfitRow::netBeforeOwnerTax), sumRows(rows, ProfitRow::received),
                sumRows(rows, ProfitRow::balance), rows, expensesByCategory, checks);
    }

    private BigDecimal safeNightlyRate(String type, LocalDate date) {
        BigDecimal rate = climateFeeRateService.nightlyRate(type, date);
        return rate == null ? BigDecimal.ZERO : rate;
    }

    public record StrDeclarationRow(String bookingId, String propertyId, String propertyName, String amaNumber, String guestName, String guestId,
                                    LocalDate checkIn, LocalDate checkOut, Integer nights, BigDecimal grossRent, String platform, String status, String warnings) {}
    public record StrDeclarationReport(String month, LocalDate dueDate, long count, BigDecimal totalGrossRent, List<StrDeclarationRow> rows) {}

    @GetMapping(path = "/str-declarations", produces = MediaType.APPLICATION_JSON_VALUE)
    public StrDeclarationReport strDeclarations(@RequestParam @DateTimeFormat(pattern = "yyyy-MM") YearMonth month, @RequestParam(required = false) String propertyId) {
        LocalDate start = month.atDay(1);
        LocalDate end = month.atEndOfMonth();
        Map<String, Room> rooms = roomRepository.findAllOrderedForDisplay().stream().collect(Collectors.toMap(Room::getId, r -> r, (a,b)->a));
        List<StrDeclarationRow> rows = bookingRepository.findAllByOrderByStartDateAsc().stream()
                .filter(b -> b.getEndDate() != null && !b.getEndDate().isBefore(start) && !b.getEndDate().isAfter(end))
                .filter(b -> propertyId == null || propertyId.isBlank() || propertyId.equals(b.getRoomId()))
                .map(b -> {
                    Room r = rooms.get(b.getRoomId());
                    String ama = r != null ? r.getAmaNumber() : null;
                    String id = b.getIdentification();
                    java.util.List<String> warns = new java.util.ArrayList<>();
                    if (ama == null || ama.isBlank()) warns.add("MISSING_AMA");
                    if (id == null || id.isBlank()) warns.add("MISSING_GUEST_ID");
                    if (b.getGrossTotal() == null) warns.add("MISSING_RENT");
                    return new StrDeclarationRow(b.getId(), b.getRoomId(), r != null ? r.getName() : b.getRoomId(), ama,
                            b.getName(), id, b.getStartDate(), b.getEndDate(), b.getNumOfNights(),
                            BookingsUtils.normalizeMoney(b.getGrossTotal()), b.getPlatformReservationId(), b.getStatus() == null ? null : b.getStatus().getValue(),
                            String.join(",", warns));
                }).toList();
        BigDecimal total = rows.stream().map(StrDeclarationRow::grossRent).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new StrDeclarationReport(month.toString(), month.plusMonths(1).atDay(20), rows.size(), BookingsUtils.normalizeMoney(total), rows);
    }

    public record ClimateFeeRow(String bookingId, String propertyId, String propertyName, String climateFeeType, LocalDate checkIn, LocalDate checkOut,
                                long nightsInMonth, BigDecimal nightlyRate, BigDecimal feeAmount) {}
    public record ClimateFeeReport(String month, LocalDate dueDate, long nightsInMonth, BigDecimal totalFee, List<ClimateFeeRow> rows) {}

    @GetMapping(path = "/climate-fee", produces = MediaType.APPLICATION_JSON_VALUE)
    public ClimateFeeReport climateFee(@RequestParam @DateTimeFormat(pattern = "yyyy-MM") YearMonth month, @RequestParam(required = false) String propertyId) {
        LocalDate start = month.atDay(1);
        LocalDate end = month.atEndOfMonth();
        Map<String, Room> rooms = roomRepository.findAllOrderedForDisplay().stream().collect(Collectors.toMap(Room::getId, r -> r, (a,b)->a));
        List<ClimateFeeRow> rows = new ArrayList<>();
        for (Booking b : bookingRepository.findAllByOrderByStartDateAsc()) {
            if (b.getStartDate() == null || b.getEndDate() == null) continue;
            if (b.getStatus() != null && !com.leonsoft.models.BookingStatus.isBookable(b.getStatus())) continue;
            if (propertyId != null && !propertyId.isBlank() && !propertyId.equals(b.getRoomId())) continue;
            LocalDate overlapStart = b.getStartDate().isAfter(start) ? b.getStartDate() : start;
            LocalDate overlapEnd = b.getEndDate().isBefore(end.plusDays(1)) ? b.getEndDate() : end.plusDays(1); // end exclusive
            long nightsInMonth = java.time.temporal.ChronoUnit.DAYS.between(overlapStart, overlapEnd);
            if (nightsInMonth <= 0) continue;
            Room r = rooms.get(b.getRoomId());
            String type = r != null ? r.getClimateFeeType() : "APARTMENT_ROOM";
            // Source of truth: climate fee by room type + season, summed per night (handles month/season split).
            BigDecimal fee = BigDecimal.ZERO;
            for (LocalDate d = overlapStart; d.isBefore(overlapEnd); d = d.plusDays(1)) {
                fee = fee.add(safeNightlyRate(type, d));
            }
            fee = BookingsUtils.normalizeMoney(fee);
            BigDecimal nightly = nightsInMonth > 0 ? BookingsUtils.normalizeMoney(fee.divide(BigDecimal.valueOf(nightsInMonth), 2, java.math.RoundingMode.HALF_UP)) : BigDecimal.ZERO;
            rows.add(new ClimateFeeRow(b.getId(), b.getRoomId(), r != null ? r.getName() : b.getRoomId(), type,
                    b.getStartDate(), b.getEndDate(), nightsInMonth, nightly, fee));
        }
        BigDecimal total = rows.stream().map(ClimateFeeRow::feeAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        long nights = rows.stream().mapToLong(ClimateFeeRow::nightsInMonth).sum();
        return new ClimateFeeReport(month.toString(), month.plusMonths(1).atEndOfMonth(), nights, BookingsUtils.normalizeMoney(total), rows);
    }

    private static BigDecimal sumBookings(List<Booking> bookings, java.util.function.Function<Booking, BigDecimal> fn) {
        return BookingsUtils.normalizeMoney(bookings.stream().map(fn).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add));
    }
    private static BigDecimal sumExp(List<Expense> expenses) {
        return BookingsUtils.normalizeMoney(expenses.stream().map(Expense::getAmount).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add));
    }

    @GetMapping(path = "/profit/pdf")
    public void profitPdf(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                          @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                          @RequestParam(required = false) String propertyId,
                          jakarta.servlet.http.HttpServletResponse response) throws java.io.IOException {
        ProfitReport report = profit(from, to, propertyId);
        response.setContentType("application/pdf");
        response.setHeader("Content-Disposition", "attachment; filename=profit-" + from + "-" + to + ".pdf");
        java.util.List<java.util.List<String>> rows = report.rows().stream()
                .map(r -> java.util.List.of(s(r.propertyName()), s(r.bookings()), s(r.nights()), m(r.grossRent()), m(r.commission()),
                        m(r.climateFeePassThrough()), m(r.otherPassThroughs()), m(r.ownerExpenses()), m(r.netBeforeOwnerTax())))
                .toList();
        long totalBookings = report.rows().stream().mapToLong(ProfitRow::bookings).sum();
        long totalNights = report.rows().stream().mapToLong(ProfitRow::nights).sum();
        java.util.List<String> totals = java.util.List.of("Total", s(totalBookings), s(totalNights), m(report.grossRent()), m(report.commission()),
                m(report.climateFeePassThrough()), m(report.otherPassThroughs()), m(report.ownerExpenses()), m(report.netBeforeOwnerTax()));
        java.util.List<com.leonsoft.services.SimpleTablePdfExporter.Section> extras = new java.util.ArrayList<>();
        if (report.expensesByCategory() != null && !report.expensesByCategory().isEmpty()) {
            extras.add(new com.leonsoft.services.SimpleTablePdfExporter.Section(
                    "Expenses by category",
                    java.util.List.of("Category", "Amount"),
                    report.expensesByCategory().stream().map(c -> java.util.List.of(s(c.categoryName()), m(c.amount()))).toList()));
        }
        ProfitChecks checks = report.checks();
        if (checks != null) {
            List<List<String>> checkRows = new ArrayList<>();
            checkRows.add(List.of("Climate fee expected (rules)", m(checks.climateFeeExpected())));
            checkRows.add(List.of("Climate fee collected (booking lines)", m(checks.climateFeeCollected())));
            checkRows.add(List.of("Climate fee difference", m(checks.climateFeeDifference())));
            if (checks.climateFeeReportTotal() != null) {
                checkRows.add(List.of("Monthly climate fee report (" + checks.climateFeeReportMonth() + ")", m(checks.climateFeeReportTotal())));
            }
            checkRows.add(List.of("Potential duplicate linked expenses", s(checks.duplicateLinkedExpenses()) + " (" + m(checks.duplicateLinkedExpensesAmount()) + ")"));
            extras.add(new com.leonsoft.services.SimpleTablePdfExporter.Section("Financial checks", List.of("Check", "Value"), checkRows));
        }
        new com.leonsoft.services.SimpleTablePdfExporter(
                "Profit summary " + from + " - " + to,
                "Money flow: Gross charged - Commission - Climate fee (pass-through) - Other pass-throughs - Owner expenses = Net before owner tax. Bookings by arrival date, expenses by expense date. ",
                java.util.List.of("Property","Bookings","Nights","Gross charged (incl. pass-throughs)","Commission","Climate fee (pass-through)","Other pass-throughs","Owner expenses","Net before owner tax"),
                rows,
                totals,
                extras
        ).export(response);
    }

    @GetMapping(path = "/str-declarations/pdf")
    public void strDeclarationsPdf(@RequestParam @DateTimeFormat(pattern = "yyyy-MM") YearMonth month, @RequestParam(required = false) String propertyId,
                                   jakarta.servlet.http.HttpServletResponse response) throws java.io.IOException {
        StrDeclarationReport report = strDeclarations(month, propertyId);
        response.setContentType("application/pdf");
        response.setHeader("Content-Disposition", "attachment; filename=str-declarations-" + month + ".pdf");
        java.util.List<java.util.List<String>> rows = report.rows().stream().map(r -> java.util.List.of(
                s(r.propertyName()), s(r.amaNumber()), s(r.guestName()), s(r.guestId()), s(r.checkIn()), s(r.checkOut()), s(r.nights()), m(r.grossRent()), s(r.status()), friendlyWarnings(r.warnings())
        )).toList();
        long totalNights = report.rows().stream().mapToLong(r -> r.nights() == null ? 0 : r.nights()).sum();
        long warningRows = report.rows().stream().filter(r -> r.warnings() != null && !r.warnings().isBlank()).count();
        java.util.List<String> totals = java.util.List.of("Total", "", "", "", "", "", s(totalNights), m(report.totalGrossRent()), "", warningRows == 0 ? "No warnings" : warningRows + " warning row(s)");
        new com.leonsoft.services.SimpleTablePdfExporter(
                "AADE STR declarations " + month + " (due " + report.dueDate() + ")",
                "Departures in selected month. Review missing AMA / guest ID / rent before submission.",
                java.util.List.of("Property","AMA","Guest","ID/Passport","Arrival","Departure","Nights","Gross charged (incl. climate fee)","Status","Warnings"),
                rows,
                totals,
                java.util.List.of()
        ).export(response);
    }

    @GetMapping(path = "/climate-fee/pdf")
    public void climateFeePdf(@RequestParam @DateTimeFormat(pattern = "yyyy-MM") YearMonth month, @RequestParam(required = false) String propertyId,
                              jakarta.servlet.http.HttpServletResponse response) throws java.io.IOException {
        ClimateFeeReport report = climateFee(month, propertyId);
        response.setContentType("application/pdf");
        response.setHeader("Content-Disposition", "attachment; filename=climate-fee-" + month + ".pdf");
        java.util.List<java.util.List<String>> rows = report.rows().stream().map(r -> java.util.List.of(
                s(r.propertyName()), friendlyClimateType(r.climateFeeType()), s(r.checkIn()), s(r.checkOut()), s(r.nightsInMonth()), m(r.nightlyRate()), m(r.feeAmount())
        )).toList();
        java.util.List<String> totals = java.util.List.of("Total", "", "", "", s(report.nightsInMonth()), "", m(report.totalFee()));
        new com.leonsoft.services.SimpleTablePdfExporter(
                "Climate resilience fee " + month + " (due " + report.dueDate() + ")",
                "Calculated by room climate-fee type and season, per night (season-crossing stays are handled).",
                java.util.List.of("Property","Type","Arrival","Departure","Nights in month","Nightly rate","Fee amount"),
                rows,
                totals,
                java.util.List.of()
        ).export(response);
    }

    private static String s(Object v) { return v == null ? "" : String.valueOf(v); }
    private static String m(java.math.BigDecimal v) { return v == null ? "0.00" : v.toPlainString(); }

    private static String friendlyWarnings(String warnings) {
        if (warnings == null || warnings.isBlank()) return "";
        java.util.List<String> out = new java.util.ArrayList<>();
        for (String code : warnings.split(",")) {
            String c = code == null ? "" : code.trim();
            if (c.isEmpty()) continue;
            out.add(switch (c) {
                case "MISSING_AMA" -> "Missing AMA";
                case "MISSING_GUEST_ID" -> "Missing guest ID";
                case "MISSING_RENT" -> "Missing rent";
                default -> c;
            });
        }
        return String.join(", ", out);
    }

    private static String friendlyClimateType(String type) {
        if (type == null || type.isBlank()) return "";
        return switch (type) {
            case "APARTMENT_ROOM" -> "Apartment / room";
            case "DETACHED_LT_80" -> "Detached house <= 80 sqm";
            case "DETACHED_GT_80" -> "Detached house > 80 sqm";
            default -> type;
        };
    }

    private static BigDecimal sumRows(List<ProfitRow> rows, java.util.function.Function<ProfitRow, BigDecimal> fn) {
        return BookingsUtils.normalizeMoney(rows.stream().map(fn).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add));
    }
}
