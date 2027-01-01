package com.leonsoft.services;

import com.leonsoft.api.FinancialReportsController;
import com.leonsoft.api.ReportRunResult;
import com.leonsoft.models.ReportDefinition;
import com.leonsoft.repositories.ReportDefinitionRepository;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ReportExecutionService {
    private final ReportDefinitionRepository reportDefinitionRepository;
    private final FinancialReportsController financialReportsController;
    private final List<ReportPlugin> reportPlugins;

    public ReportExecutionService(ReportDefinitionRepository reportDefinitionRepository,
                                  FinancialReportsController financialReportsController,
                                  List<ReportPlugin> reportPlugins) {
        this.reportDefinitionRepository = reportDefinitionRepository;
        this.financialReportsController = financialReportsController;
        this.reportPlugins = reportPlugins == null ? List.of() : reportPlugins;
    }

    public ReportRunResult run(String definitionId, LocalDate from, LocalDate to, String assetId, String assetType, String groupByOverride) {
        ReportDefinition def = reportDefinitionRepository.findById(definitionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Report definition not found: " + definitionId));
        Map<String, Object> config = parseConfig(def.getConfigJson());
        String groupBy = (groupByOverride != null && !groupByOverride.isBlank()) ? groupByOverride : String.valueOf(config.getOrDefault("groupBy", "asset"));
        String kind = def.getKind() == null ? "" : def.getKind().toUpperCase(Locale.ROOT);

        Map<String, Object> params = new LinkedHashMap<>();
        params.put("from", from == null ? null : from.toString());
        params.put("to", to == null ? null : to.toString());
        params.put("assetId", assetId);
        params.put("assetType", assetType);
        params.put("groupBy", groupBy);

        return switch (kind) {
            case "PROFIT", "EXPENSES_BY_CATEGORY" -> runProfitLike(def, from, to, assetId, assetType, groupBy, params, kind);
            case "BOOKINGS" -> runBookingsSummary(def, params, groupBy);
            case "STATUTORY_PLUGIN" -> runStatutory(def, params, config, from, to, assetId, assetType, groupBy);
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported report kind: " + kind);
        };
    }

    private ReportRunResult runProfitLike(ReportDefinition def, LocalDate from, LocalDate to, String assetId, String assetType,
                                          String groupBy, Map<String, Object> params, String kind) {
        if (from == null || to == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "from and to are required.");
        FinancialReportsController.ProfitReport report = financialReportsController.profit(from, to, assetId, assetType, groupBy);
        List<String> columns;
        List<Map<String, Object>> rows = new ArrayList<>();
        if ("EXPENSES_BY_CATEGORY".equals(kind)) {
            columns = List.of("category", "amount");
            for (var c : report.expensesByCategory()) {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("category", c.categoryName());
                row.put("categoryId", c.categoryId());
                row.put("amount", c.amount());
                rows.add(row);
            }
        } else {
            columns = List.of("assetName", "assetType", "bookings", "nights", "grossRent", "commission", "ownerExpenses", "netBeforeOwnerTax");
            for (var r : report.rows()) {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("assetId", r.assetId());
                row.put("assetName", r.assetName());
                row.put("assetType", r.assetType());
                row.put("bookings", r.bookings());
                row.put("nights", r.nights());
                row.put("grossRent", r.grossRent());
                row.put("commission", r.commission());
                row.put("passThroughTotal", r.passThroughTotal());
                row.put("ownerExpenses", r.ownerExpenses());
                row.put("netBeforeOwnerTax", r.netBeforeOwnerTax());
                row.put("received", r.received());
                row.put("balance", r.balance());
                rows.add(row);
            }
        }

        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("grossRent", report.grossRent());
        totals.put("commission", report.commission());
        totals.put("passThroughTotal", report.passThroughTotal());
        totals.put("ownerExpenses", report.ownerExpenses());
        totals.put("netBeforeOwnerTax", report.netBeforeOwnerTax());
        totals.put("received", report.received());
        totals.put("balance", report.balance());

        Map<String, Object> checks = new LinkedHashMap<>();
        if (report.checks() != null) {
            checks.put("statutoryLabel", report.checks().statutoryLabel());
            checks.put("climateFeeExpected", report.checks().climateFeeExpected());
            checks.put("climateFeeCollected", report.checks().climateFeeCollected());
            checks.put("climateFeeDifference", report.checks().climateFeeDifference());
            checks.put("duplicateLinkedExpenses", report.checks().duplicateLinkedExpenses());
            checks.put("duplicateLinkedExpensesAmount", report.checks().duplicateLinkedExpensesAmount());
        }

        List<Map<String, Object>> chart = new ArrayList<>();
        for (var r : report.rows()) {
            Map<String, Object> p = new LinkedHashMap<>();
            p.put("label", r.assetName());
            p.put("value", r.netBeforeOwnerTax());
            chart.add(p);
        }

        return new ReportRunResult(def.getId(), def.getName(), kind, groupBy, params, columns, rows, totals, checks, chart);
    }

    private ReportRunResult runBookingsSummary(ReportDefinition def, Map<String, Object> params, String groupBy) {
        // Bookings rendering is currently handled by existing frontend/bookings report endpoints.
        // Return canonical metadata so HTML/PDF dispatch can stay unified.
        return new ReportRunResult(def.getId(), def.getName(), "BOOKINGS", groupBy, params,
                List.of("name","asset","startDate","endDate","gross","received","balance"),
                List.of(), Map.of("note", "Use bookings report endpoint/UI for detailed rows."), Map.of(), List.of());
    }

    private ReportRunResult runStatutory(ReportDefinition def, Map<String, Object> params, Map<String, Object> config,
                                         LocalDate from, LocalDate to, String assetId, String assetType, String groupBy) {
        String pluginId = String.valueOf(config.getOrDefault("pluginId", "")).trim();
        for (ReportPlugin plugin : reportPlugins) {
            if (!pluginId.isBlank() && plugin.id().equalsIgnoreCase(pluginId)) {
                return plugin.run(def, from, to, assetId, assetType, groupBy, config);
            }
        }
        for (ReportPlugin plugin : reportPlugins) {
            if (plugin.supports(def)) {
                return plugin.run(def, from, to, assetId, assetType, groupBy, config);
            }
        }
        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("pluginId", pluginId.isBlank() ? "none" : pluginId);
        totals.put("note", "No report plugin found for this definition.");
        return new ReportRunResult(def.getId(), def.getName(), "STATUTORY_PLUGIN", "none", params,
                List.of("report"), List.of(), totals, Map.of(), List.of());
    }

    private static Map<String, Object> parseConfig(String json) {
        if (json == null || json.isBlank()) return Map.of();
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> map = new tools.jackson.databind.ObjectMapper().readValue(json, Map.class);
            return map == null ? Map.of() : map;
        } catch (Exception e) {
            return Map.of();
        }
    }
}
