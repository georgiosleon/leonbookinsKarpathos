package com.leonsoft.api;

import com.leonsoft.models.Asset;
import com.leonsoft.models.Booking;
import com.leonsoft.models.ExpenseCategoryOption;
import com.leonsoft.models.FinancialLine;
import com.leonsoft.repositories.AssetRepository;
import com.leonsoft.repositories.BookingRepository;
import com.leonsoft.services.BookingsUtils;
import com.leonsoft.services.FinancialLedgerService;
import com.leonsoft.services.StatutoryReportPlugin;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Asset-type-agnostic money report. Jurisdiction-specific checks come from {@link StatutoryReportPlugin}. */
@RestController
@RequestMapping("/api/v1/financial-reports")
public class FinancialReportsController {
    private final BookingRepository bookingRepository;
    private final AssetRepository assetRepository;
    private final FinancialLedgerService ledger;
    private final Map<String, StatutoryReportPlugin> plugins;

    public FinancialReportsController(BookingRepository bookingRepository, AssetRepository assetRepository,
                                      FinancialLedgerService ledger, List<StatutoryReportPlugin> plugins) {
        this.bookingRepository = bookingRepository;
        this.assetRepository = assetRepository;
        this.ledger = ledger;
        this.plugins = plugins.stream().collect(Collectors.toMap(StatutoryReportPlugin::assetType, p -> p, (a, b) -> a));
    }

    public record ProfitRow(String assetId, String assetName, String assetType, long bookings, long nights, BigDecimal grossRent, BigDecimal commission,
                            BigDecimal climateFeePassThrough, BigDecimal otherPassThroughs, BigDecimal passThroughTotal,
                            BigDecimal ownerExpenses, BigDecimal netBeforeOwnerTax, BigDecimal received, BigDecimal balance) {}
    public record ExpenseCategoryTotal(String categoryId, String categoryName, BigDecimal amount) {}
    public record ProfitChecks(String statutoryLabel, BigDecimal climateFeeExpected, BigDecimal climateFeeCollected, BigDecimal climateFeeDifference,
                               BigDecimal climateFeeReportTotal, String climateFeeReportMonth,
                               long duplicateLinkedExpenses, BigDecimal duplicateLinkedExpensesAmount) {}
    public record ProfitReport(String statutoryLabel, BigDecimal grossRent, BigDecimal commission, BigDecimal climateFeePassThrough,
                               BigDecimal otherPassThroughs, BigDecimal passThroughTotal, BigDecimal ownerExpenses,
                               BigDecimal netBeforeOwnerTax, BigDecimal received, BigDecimal balance, List<ProfitRow> rows,
                               List<ExpenseCategoryTotal> expensesByCategory, ProfitChecks checks) {}

    public ProfitReport profit(LocalDate from, LocalDate to, String assetId, String assetType) {
        return profit(from, to, assetId, assetType, "asset");
    }

    @GetMapping(path = "/profit", produces = MediaType.APPLICATION_JSON_VALUE)
    public ProfitReport profit(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                               @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                               @RequestParam(required = false) String assetId,
                               @RequestParam(required = false) String assetType,
                               @RequestParam(required = false, defaultValue = "asset") String groupBy) {
        List<Booking> bookings = bookingRepository.findAllByOrderByStartDateAsc();
        ledger.loadTotals(bookings);
        List<Booking> inPeriod = bookings.stream()
                .filter(b -> b.getStartDate() != null && !b.getStartDate().isBefore(from) && !b.getStartDate().isAfter(to))
                .filter(b -> b.getStatus() == null || com.leonsoft.models.BookingStatus.isBookable(b.getStatus()))
                .filter(b -> assetId == null || assetId.isBlank() || assetId.equals(b.getAssetId()))
                .filter(b -> assetType == null || assetType.isBlank() || assetType.equals(b.getAssetType()))
                .toList();
        List<FinancialLine> expenses = ledger.expensesBetween(from, to).stream()
                .filter(e -> assetId == null || assetId.isBlank() || assetId.equals(e.getAssetId()))
                .filter(e -> assetType == null || assetType.isBlank() || assetType.equals(e.getAssetType()))
                .toList();
        Map<String, Asset> assets = assetRepository.findAllOrderedForDisplay().stream()
                .collect(Collectors.toMap(Asset::getId, r -> r, (a, b) -> a));
        boolean byMonth = "month".equalsIgnoreCase(groupBy);
        Map<String, List<Booking>> byProp;
        Map<String, List<FinancialLine>> expByProp;
        Set<String> propIds = new TreeSet<>();
        if (byMonth) {
            byProp = inPeriod.stream().collect(Collectors.groupingBy(b -> b.getStartDate().getYear() + "-" + String.format("%02d", b.getStartDate().getMonthValue())));
            expByProp = expenses.stream().collect(Collectors.groupingBy(e -> e.getLineDate() == null ? "unknown" : (e.getLineDate().getYear() + "-" + String.format("%02d", e.getLineDate().getMonthValue()))));
            propIds.addAll(byProp.keySet());
            propIds.addAll(expByProp.keySet());
        } else {
            byProp = inPeriod.stream().collect(Collectors.groupingBy(Booking::getAssetId));
            expByProp = expenses.stream().collect(Collectors.groupingBy(FinancialLine::getAssetId));
            propIds.addAll(byProp.keySet());
            propIds.addAll(expByProp.keySet());
            if (assetId != null && !assetId.isBlank()) {
                propIds.clear();
                propIds.add(assetId);
            }
        }

        // Split pass-through lines into plugin-defined statutory fee vs other collected/remitted items.
        Map<String, BigDecimal[]> passSplit = new HashMap<>();
        for (Booking b : inPeriod) {
            StatutoryReportPlugin plugin = pluginFor(assets.get(b.getAssetId()));
            BigDecimal statutory = BigDecimal.ZERO;
            BigDecimal other = BigDecimal.ZERO;
            for (FinancialLine line : FinancialLedgerService.byKind(ledger.lines(b.getId()), FinancialLine.PASSTHROUGH)) {
                BigDecimal amount = line.getAmount() == null ? BigDecimal.ZERO : line.getAmount();
                if (plugin != null && plugin.isStatutoryPassThrough(line)) statutory = statutory.add(amount);
                else other = other.add(amount);
            }
            passSplit.put(b.getId(), new BigDecimal[]{BookingsUtils.normalizeMoney(statutory), BookingsUtils.normalizeMoney(other)});
        }

        List<ProfitRow> rows = new ArrayList<>();
        for (String pid : propIds) {
            List<Booking> bs = byProp.getOrDefault(pid, List.of());
            List<FinancialLine> es = expByProp.getOrDefault(pid, List.of());
            BigDecimal gross = sumBookings(bs, Booking::getGrossTotal);
            BigDecimal commission = sumBookings(bs, Booking::getCostsTotal);
            BigDecimal statutory = sumBookings(bs, b -> {
                BigDecimal[] split = passSplit.get(b.getId());
                return split == null ? BigDecimal.ZERO : split[0];
            });
            BigDecimal otherPass = sumBookings(bs, b -> {
                BigDecimal[] split = passSplit.get(b.getId());
                return split == null ? BigDecimal.ZERO : split[1];
            });
            BigDecimal passThroughTotal = BookingsUtils.normalizeMoney(statutory.add(otherPass));
            BigDecimal ownerExpenses = sumLines(es);
            BigDecimal net = BookingsUtils.normalizeMoney(gross.subtract(passThroughTotal).subtract(commission).subtract(ownerExpenses));
            BigDecimal received = sumBookings(bs, Booking::getReceivedTotal);
            BigDecimal balance = sumBookings(bs, Booking::getBalance);
            Asset asset = assets.get(pid);
            String name = byMonth ? pid : (asset != null ? asset.getName() : pid);
            long nights = bs.stream().mapToLong(b -> b.getNumOfNights() == null ? 0 : b.getNumOfNights()).sum();
            String type = byMonth ? "month" : (asset != null ? asset.getAssetType() : (bs.isEmpty() ? null : bs.get(0).getAssetType()));
            rows.add(new ProfitRow(pid, name, type, bs.size(), nights, gross, commission, statutory, otherPass, passThroughTotal,
                    ownerExpenses, net, received, balance));
        }
        Map<String, BigDecimal> expByCat = new LinkedHashMap<>();
        for (FinancialLine e : expenses) {
            String key = ExpenseCategoryOption.normalizedId(e.getCategory());
            if (key == null) key = "__uncategorized__";
            expByCat.merge(key, e.getAmount() == null ? BigDecimal.ZERO : e.getAmount(), BigDecimal::add);
        }
        List<ExpenseCategoryTotal> expensesByCategory = expByCat.entrySet().stream()
                .map(entry -> new ExpenseCategoryTotal(
                        "__uncategorized__".equals(entry.getKey()) ? null : entry.getKey(),
                        "__uncategorized__".equals(entry.getKey()) ? "Uncategorized" : ExpenseCategoryOption.labelFor(entry.getKey()),
                        BookingsUtils.normalizeMoney(entry.getValue())))
                .sorted((a, b) -> b.amount().compareTo(a.amount()))
                .toList();

        String statutoryLabel = null;
        BigDecimal statutoryExpected = BigDecimal.ZERO;
        LocalDate periodEndExclusive = to.plusDays(1);
        for (Booking b : inPeriod) {
            Asset asset = assets.get(b.getAssetId());
            StatutoryReportPlugin plugin = pluginFor(asset);
            if (plugin == null) continue;
            if (statutoryLabel == null) statutoryLabel = plugin.passThroughName();
            LocalDate nightStart = b.getStartDate().isBefore(from) ? from : b.getStartDate();
            LocalDate nightEnd = b.getEndDate().isBefore(periodEndExclusive) ? b.getEndDate() : periodEndExclusive;
            for (LocalDate d = nightStart; d.isBefore(nightEnd); d = d.plusDays(1)) {
                BigDecimal expected = plugin.expectedNightlyAmount(asset, b, d);
                statutoryExpected = statutoryExpected.add(expected == null ? BigDecimal.ZERO : expected);
            }
        }
        statutoryExpected = BookingsUtils.normalizeMoney(statutoryExpected);
        BigDecimal statutoryCollected = sumRows(rows, ProfitRow::climateFeePassThrough);
        BigDecimal statutoryDifference = BookingsUtils.normalizeMoney(statutoryCollected.subtract(statutoryExpected));
        FinancialLedgerService.DuplicateChecks duplicates = ledger.checkDuplicateLinkedExpenses(expenses);

        String statutoryReportMonth = null;
        BigDecimal statutoryReportTotal = null;
        if (isFullMonth(from, to)) {
            YearMonth ym = YearMonth.from(from);
            for (StatutoryReportPlugin plugin : plugins.values()) {
                if (statutoryLabel == null || plugin.passThroughName().equalsIgnoreCase(statutoryLabel)) {
                    statutoryReportMonth = ym.toString();
                    statutoryReportTotal = BookingsUtils.normalizeMoney(plugin.monthlyReportTotal(ym, assetId));
                    break;
                }
            }
        }
        ProfitChecks checks = new ProfitChecks(statutoryLabel, statutoryExpected, statutoryCollected, statutoryDifference,
                statutoryReportTotal, statutoryReportMonth, duplicates.count(), duplicates.amount());
        return new ProfitReport(statutoryLabel, sumRows(rows, ProfitRow::grossRent), sumRows(rows, ProfitRow::commission),
                statutoryCollected, sumRows(rows, ProfitRow::otherPassThroughs), sumRows(rows, ProfitRow::passThroughTotal),
                sumRows(rows, ProfitRow::ownerExpenses), sumRows(rows, ProfitRow::netBeforeOwnerTax),
                sumRows(rows, ProfitRow::received), sumRows(rows, ProfitRow::balance), rows, expensesByCategory, checks);
    }

    private static boolean isFullMonth(LocalDate from, LocalDate to) {
        return from.getYear() == to.getYear() && from.getMonth() == to.getMonth()
                && from.getDayOfMonth() == 1 && to.getDayOfMonth() == to.lengthOfMonth();
    }

    private StatutoryReportPlugin pluginFor(Asset asset) {
        if (asset == null || asset.getAssetType() == null) return null;
        return plugins.get(asset.getAssetType());
    }

    private static BigDecimal sumBookings(List<Booking> bookings, Function<Booking, BigDecimal> fn) {
        return BookingsUtils.normalizeMoney(bookings.stream().map(fn).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add));
    }

    private static BigDecimal sumLines(List<FinancialLine> lines) {
        return BookingsUtils.normalizeMoney(lines.stream().map(FinancialLine::getAmount)
                .filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add));
    }

    public record CashForecastRow(String bookingId, String expectedDate, String dateBasis, String assetId, String assetName, String assetType,
                                   String guestName, String status, BigDecimal grossTotal, BigDecimal received, BigDecimal balance) {}
    public record CashForecastReport(String from, String to, long count, BigDecimal grossTotal, BigDecimal received, BigDecimal balance,
                                     List<CashForecastRow> rows) {}

    @GetMapping(path = "/cash-forecast", produces = MediaType.APPLICATION_JSON_VALUE)
    public CashForecastReport cashForecast(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                           @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                           @RequestParam(required = false) String assetType) {
        return buildCashForecast(from, to, assetType);
    }

    @GetMapping(path = "/cash-forecast/pdf")
    public void cashForecastPdf(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                @RequestParam(required = false) String assetType,
                                jakarta.servlet.http.HttpServletResponse response) throws java.io.IOException {
        CashForecastReport report = buildCashForecast(from, to, assetType);
        response.setContentType("application/pdf");
        response.setHeader("Content-Disposition", "attachment; filename=cash-forecast-" + from + "-" + (to == null ? "all" : to) + ".pdf");
        List<List<String>> rows = report.rows().stream()
                .map(r -> List.of(s(r.expectedDate()), s(r.assetName()), s(r.guestName()), s(r.status()), m(r.grossTotal()), m(r.received()), m(r.balance()), s(r.dateBasis())))
                .toList();
        List<String> totals = List.of("Total", "", "", String.valueOf(report.count()), m(report.grossTotal()), m(report.received()), m(report.balance()), "");
        new com.leonsoft.services.SimpleTablePdfExporter(
                "Cash forecast " + from + " - " + (to == null ? "upcoming" : to.toString()),
                "Expected incoming money = unpaid balance (gross - received) for Active/Paid bookings. Date uses due date when set, otherwise arrival date.",
                List.of("Expected date", "Asset", "Guest", "Status", "Gross total", "Received", "Balance due", "Date basis"),
                rows,
                totals,
                List.of()
        ).export(response);
    }

    private CashForecastReport buildCashForecast(LocalDate from, LocalDate to, String assetType) {
        String normalizedType = (assetType == null || assetType.isBlank()) ? null : assetType.trim().toLowerCase(java.util.Locale.ROOT);
        Map<String, Asset> assets = assetRepository.findAllOrderedForDisplay().stream().collect(Collectors.toMap(Asset::getId, r -> r, (a,b)->a));
        List<Booking> bookings = bookingRepository.findAllByOrderByStartDateAsc();
        ledger.loadTotals(bookings);
        List<CashForecastRow> rows = new ArrayList<>();
        for (Booking b : bookings) {
            if (b.getStatus() == null || !com.leonsoft.models.BookingStatus.isBookable(b.getStatus())) continue;
            String rowType = b.getAssetType() != null && !b.getAssetType().isBlank() ? b.getAssetType().trim().toLowerCase(java.util.Locale.ROOT)
                    : (assets.get(b.getAssetId()) == null || assets.get(b.getAssetId()).getAssetType() == null ? "" : assets.get(b.getAssetId()).getAssetType().trim().toLowerCase(java.util.Locale.ROOT));
            if (normalizedType != null && !normalizedType.equals(rowType)) continue;
            BigDecimal gross = b.getGrossTotal() == null ? BigDecimal.ZERO : b.getGrossTotal();
            BigDecimal received = b.getReceivedTotal() == null ? BigDecimal.ZERO : b.getReceivedTotal();
            BigDecimal balance = gross.subtract(received);
            if (balance.compareTo(BigDecimal.ZERO) <= 0) continue;
            LocalDate expected = b.getDueDate() != null ? b.getDueDate() : b.getStartDate();
            if (expected == null) continue;
            if (from != null && expected.isBefore(from)) continue;
            if (to != null && expected.isAfter(to)) continue;
            String basis = b.getDueDate() != null ? "Due date" : "Arrival (estimated)";
            rows.add(new CashForecastRow(b.getId(), expected.toString(), basis, b.getAssetId(),
                    b.getAssetName() != null ? b.getAssetName() : (assets.get(b.getAssetId()) == null ? "" : assets.get(b.getAssetId()).getName()),
                    rowType,
                    b.getName(), b.getStatus() == null ? "" : b.getStatus().name(), gross, received, balance));
        }
        rows.sort(java.util.Comparator.comparing(CashForecastRow::expectedDate).thenComparing(r -> s(r.guestName())));
        BigDecimal grossTotal = rows.stream().map(CashForecastRow::grossTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal receivedTotal = rows.stream().map(CashForecastRow::received).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal balanceTotal = rows.stream().map(CashForecastRow::balance).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new CashForecastReport(from == null ? "" : from.toString(), to == null ? "" : to.toString(), rows.size(),
                BookingsUtils.normalizeMoney(grossTotal), BookingsUtils.normalizeMoney(receivedTotal), BookingsUtils.normalizeMoney(balanceTotal), rows);
    }

    private static BigDecimal sumRows(List<ProfitRow> rows, Function<ProfitRow, BigDecimal> fn) {
        return BookingsUtils.normalizeMoney(rows.stream().map(fn).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add));
    }

    private static String s(Object v) { return v == null ? "" : String.valueOf(v); }
    private static String m(BigDecimal v) { return v == null ? "0.00" : v.toPlainString(); }

    @GetMapping(path = "/profit/pdf")
    public void profitPdf(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                          @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                          @RequestParam(required = false) String assetId,
                          @RequestParam(required = false) String assetType,
                          @RequestParam(required = false, defaultValue = "asset") String groupBy,
                          jakarta.servlet.http.HttpServletResponse response) throws java.io.IOException {
        ProfitReport report = profit(from, to, assetId, assetType, groupBy);
        String statutoryColumn = s(report.statutoryLabel()) + " (pass-through)";
        response.setContentType("application/pdf");
        response.setHeader("Content-Disposition", "attachment; filename=profit-" + from + "-" + to + ".pdf");
        List<List<String>> rows = report.rows().stream()
                .map(r -> List.of(s(r.assetName()), s(r.assetType()), s(r.bookings()), s(r.nights()), m(r.grossRent()), m(r.commission()),
                        m(r.climateFeePassThrough()), m(r.otherPassThroughs()), m(r.ownerExpenses()), m(r.netBeforeOwnerTax())))
                .toList();
        long totalBookings = report.rows().stream().mapToLong(ProfitRow::bookings).sum();
        long totalNights = report.rows().stream().mapToLong(ProfitRow::nights).sum();
        List<String> totals = List.of("Total", "", s(totalBookings), s(totalNights), m(report.grossRent()), m(report.commission()),
                m(report.climateFeePassThrough()), m(report.otherPassThroughs()), m(report.ownerExpenses()), m(report.netBeforeOwnerTax()));
        List<com.leonsoft.services.SimpleTablePdfExporter.Section> extras = new ArrayList<>();
        if (report.expensesByCategory() != null && !report.expensesByCategory().isEmpty()) {
            extras.add(new com.leonsoft.services.SimpleTablePdfExporter.Section(
                    "Expenses by category",
                    List.of("Category", "Amount"),
                    report.expensesByCategory().stream().map(c -> List.of(s(c.categoryName()), m(c.amount()))).toList()));
        }
        ProfitChecks checks = report.checks();
        if (checks != null) {
            List<List<String>> checkRows = new ArrayList<>();
            if (checks.statutoryLabel() != null) {
                checkRows.add(List.of(checks.statutoryLabel() + " expected (rules)", m(checks.climateFeeExpected())));
                checkRows.add(List.of(checks.statutoryLabel() + " collected (booking lines)", m(checks.climateFeeCollected())));
                checkRows.add(List.of(checks.statutoryLabel() + " difference", m(checks.climateFeeDifference())));
                if (checks.climateFeeReportTotal() != null) {
                    checkRows.add(List.of("Monthly " + checks.statutoryLabel() + " report (" + checks.climateFeeReportMonth() + ")",
                            m(checks.climateFeeReportTotal())));
                }
            }
            checkRows.add(List.of("Potential duplicate linked expenses",
                    s(checks.duplicateLinkedExpenses()) + " (" + m(checks.duplicateLinkedExpensesAmount()) + ")"));
            extras.add(new com.leonsoft.services.SimpleTablePdfExporter.Section("Financial checks", List.of("Check", "Value"), checkRows));
        }
        new com.leonsoft.services.SimpleTablePdfExporter(
                "Profit summary " + from + " - " + to,
                "Money flow: Gross charged - Commission - Statutory pass-through - Other pass-throughs - Owner expenses = Net before owner tax. Bookings by arrival date, expenses by expense date. ",
                List.of("Property", "Bookings", "Nights", "Gross charged (incl. pass-throughs)", "Commission",
                        statutoryColumn, "Other pass-throughs", "Owner expenses", "Net before owner tax"),
                rows,
                totals,
                extras
        ).export(response);
    }
}
