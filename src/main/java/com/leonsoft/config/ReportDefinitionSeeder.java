package com.leonsoft.config;

import com.leonsoft.models.ReportDefinition;
import com.leonsoft.repositories.ReportDefinitionRepository;
import jakarta.annotation.PostConstruct;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class ReportDefinitionSeeder {
    private static final Logger log = LoggerFactory.getLogger(ReportDefinitionSeeder.class);
    private final ReportDefinitionRepository repo;

    public ReportDefinitionSeeder(ReportDefinitionRepository repo) { this.repo = repo; }

    @PostConstruct
    @Transactional
    public void seed() {
        List<ReportDefinition> defs = List.of(
            new ReportDefinition("profit-by-asset", "Profit by asset", "Gross, costs, pass-throughs, expenses, net by asset.", "PROFIT", null, true, 1,
                "{\"groupBy\":\"asset\",\"showChart\":true,\"chart\":\"bar\",\"filters\":{\"dateRange\":true,\"assetType\":true,\"asset\":true}}"),
            new ReportDefinition("profit-by-month", "Profit by month", "Monthly profit summary.", "PROFIT", null, true, 2,
                "{\"groupBy\":\"month\",\"showChart\":true,\"chart\":\"line\",\"filters\":{\"dateRange\":true,\"assetType\":true,\"asset\":true}}"),
            new ReportDefinition("expenses-by-category", "Expenses by category", "Owner/operational expenses grouped by category.", "EXPENSES_BY_CATEGORY", null, true, 3,
                "{\"groupBy\":\"category\",\"showChart\":true,\"chart\":\"bar\",\"filters\":{\"dateRange\":true,\"assetType\":true,\"asset\":true}}"),
            new ReportDefinition("bookings-summary", "Bookings list & summary", "Bookings in period with totals and filters.", "BOOKINGS", null, true, 4,
                "{\"groupBy\":\"none\",\"showChart\":false,\"chart\":\"none\",\"filters\":{\"dateRange\":true,\"assetType\":true,\"asset\":true,\"agency\":true,\"customerType\":true,\"name\":true,\"paymentStatus\":true}}"),
            new ReportDefinition("cash-forecast", "Cash forecast", "Expected incoming money from unpaid balances (due date / arrival).", "CASH_FORECAST", null, true, 5,
                "{\"groupBy\":\"dueDate\",\"showChart\":false,\"chart\":\"none\",\"filters\":{\"dateRange\":true,\"assetType\":true,\"asset\":false,\"horizon\":true}}"),
            new ReportDefinition("rooms-statutory", "Rooms statutory (Greek)", "AADE / climate fee / stayover statutory reports for rooms.", "STATUTORY_PLUGIN", "rooms", true, 6,
                "{\"pluginId\":\"rooms-statutory\",\"filters\":{\"month\":true,\"year\":true,\"asset\":true}}")
        );
        int added = 0;
        for (ReportDefinition def : defs) {
            if (repo.existsById(def.getId())) continue;
            repo.save(def);
            added++;
        }
        if (added > 0) log.info("Seeded missing report definitions: {}", added);
    }
}
