package com.leonsoft.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Final DB normalization step: enable FK enforcement and add idempotent indexes. */
@Component
public class DatabaseFinalizer {
    private static final Logger log = LoggerFactory.getLogger(DatabaseFinalizer.class);
    private final JdbcTemplate jdbc;

    public DatabaseFinalizer(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @PostConstruct
    public void finalizeSchema() {
        jdbc.execute("PRAGMA foreign_keys=ON");
        // Idempotent indexes for the generic model.
        exec("CREATE INDEX IF NOT EXISTS idx_assets_type_active ON assets(asset_type, active)");
        exec("CREATE INDEX IF NOT EXISTS idx_bookings_asset_dates ON bookings(asset_id, start_date, end_date)");
        exec("CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status)");
        exec("CREATE INDEX IF NOT EXISTS idx_financial_lines_booking ON financial_lines(booking_id, kind)");
        exec("CREATE INDEX IF NOT EXISTS idx_financial_lines_asset_date ON financial_lines(asset_id, line_date)");
        exec("CREATE INDEX IF NOT EXISTS idx_fee_rules_active ON fee_rules(active, display_order)");
        try {
            String ok = jdbc.queryForObject("PRAGMA integrity_check", String.class);
            log.info("SQLite integrity_check: {}", ok);
        } catch (Exception e) {
            log.warn("SQLite integrity_check failed: {}", e.getMessage());
        }
    }

    private void exec(String sql) {
        try {
            jdbc.execute(sql);
        } catch (Exception e) {
            log.warn("DB finalizer skipped '{}': {}", sql, e.getMessage());
        }
    }
}
