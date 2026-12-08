package com.leonsoft.config;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.DependsOn;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;

/**
 * Applies safe, idempotent DB integrity fixes for existing SQLite databases.
 *
 * <p>It does not rebuild tables (SQLite would require a full migration for FK/NOT NULL
 * retrofits). It adds defensive indexes/checks that are safe with the current data model.
 */
@Component
@DependsOn("entityManagerFactory")
public class DatabaseSchemaFixer {

    private static final Logger log = LoggerFactory.getLogger(DatabaseSchemaFixer.class);

    private final DataSource dataSource;

    public DatabaseSchemaFixer(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @PostConstruct
    public void apply() {
        try (Connection connection = dataSource.getConnection();
             Statement statement = connection.createStatement()) {
            assertNoOrphanBookings(statement);
            assertNoDuplicateRooms(statement);
            createIndexIfMissing(statement,
                    "idx_rooms_type_name_nocase",
                    "CREATE UNIQUE INDEX IF NOT EXISTS idx_rooms_type_name_nocase ON rooms(resource_type, lower(name))");
            assertNoDuplicateCustomerTypes(statement);
            createIndexIfMissingWhenTableExists(connection, statement,
                    "customer_types",
                    "idx_customer_types_name_nocase",
                    "CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_types_name_nocase ON customer_types(lower(name))");
            assertNoDuplicateBookingAgencies(statement);
            createIndexIfMissingWhenTableExists(connection, statement,
                    "booking_agencies",
                    "idx_booking_agencies_name_nocase",
                    "CREATE UNIQUE INDEX IF NOT EXISTS idx_booking_agencies_name_nocase ON booking_agencies(lower(name))");
            assertNoDuplicateGuestCountOptions(statement);
            createIndexIfMissingWhenTableExists(connection, statement,
                    "guest_count_options",
                    "idx_guest_count_options_value",
                    "CREATE UNIQUE INDEX IF NOT EXISTS idx_guest_count_options_value ON guest_count_options(value)");
            backfillMissingRoomDisplayOrder(connection);
            ensureDefaultCustomerTypes(connection);
            ensureDefaultBookingAgencies(connection);
            ensureDefaultGuestCountOptions(connection);
            backfillGuestCountOptionLabels(connection);
            log.info("Database schema fixes applied (idempotent).");
        } catch (SQLException e) {
            throw new IllegalStateException("Failed to apply safe database schema fixes", e);
        }
    }

    private static void createIndexIfMissing(Statement statement, String indexName, String sql) throws SQLException {
        statement.execute(sql);
        log.info("Ensured index {}", indexName);
    }

    private static void createIndexIfMissingWhenTableExists(Connection connection, Statement statement,
            String tableName, String indexName, String sql) throws SQLException {
        if (!tableExists(connection, tableName)) {
            return;
        }
        createIndexIfMissing(statement, indexName, sql);
    }

    private static void assertNoOrphanBookings(Statement statement) throws SQLException {
        List<String> problems = new ArrayList<>();
        problems.addAll(orphanProblems(statement,
                "SELECT id, room_id FROM bookings WHERE room_id IS NULL OR trim(room_id) = ''",
                "booking with missing room_id"));
        problems.addAll(orphanProblems(statement,
                "SELECT b.id, b.room_id FROM bookings b LEFT JOIN rooms r ON b.room_id = r.id WHERE r.id IS NULL",
                "booking with orphan room_id"));
        problems.addAll(orphanProblems(statement,
                "SELECT b.id, CAST(b.user_id AS TEXT) FROM bookings b "
                        + "LEFT JOIN users u ON b.user_id = u.id "
                        + "WHERE b.user_id IS NOT NULL AND u.id IS NULL",
                "booking with orphan user_id"));
        if (!problems.isEmpty()) {
            throw new IllegalStateException("Database integrity check failed: " + String.join("; ", problems));
        }
    }

    private static List<String> orphanProblems(Statement statement, String sql, String label) throws SQLException {
        List<String> problems = new ArrayList<>();
        try (ResultSet rs = statement.executeQuery(sql)) {
            while (rs.next() && problems.size() < 5) {
                problems.add(label + " (booking=" + rs.getString(1) + ", ref=" + rs.getString(2) + ")");
            }
        }
        return problems;
    }

    private static void assertNoDuplicateRooms(Statement statement) throws SQLException {
        String sql = "SELECT resource_type, lower(name) AS n, COUNT(*) AS c "
                + "FROM rooms GROUP BY resource_type, lower(name) HAVING COUNT(*) > 1";
        try (ResultSet rs = statement.executeQuery(sql)) {
            if (rs.next()) {
                throw new IllegalStateException("Database integrity check failed: duplicate room name for type="
                        + rs.getString(1) + " name=" + rs.getString(2));
            }
        }
    }

    private static void assertNoDuplicateCustomerTypes(Statement statement) throws SQLException {
        if (!tableExists(statement.getConnection(), "customer_types")) {
            return;
        }
        String sql = "SELECT lower(name) AS n, COUNT(*) AS c FROM customer_types GROUP BY lower(name) HAVING COUNT(*) > 1";
        try (ResultSet rs = statement.executeQuery(sql)) {
            if (rs.next()) {
                throw new IllegalStateException("Database integrity check failed: duplicate customer type name=" + rs.getString(1));
            }
        }
    }

    private static void assertNoDuplicateBookingAgencies(Statement statement) throws SQLException {
        if (!tableExists(statement.getConnection(), "booking_agencies")) {
            return;
        }
        String sql = "SELECT lower(name) AS n, COUNT(*) AS c FROM booking_agencies GROUP BY lower(name) HAVING COUNT(*) > 1";
        try (ResultSet rs = statement.executeQuery(sql)) {
            if (rs.next()) {
                throw new IllegalStateException("Database integrity check failed: duplicate booking agency name=" + rs.getString(1));
            }
        }
    }

    private static void assertNoDuplicateGuestCountOptions(Statement statement) throws SQLException {
        if (!tableExists(statement.getConnection(), "guest_count_options")) {
            return;
        }
        String sql = "SELECT value, COUNT(*) AS c FROM guest_count_options GROUP BY value HAVING COUNT(*) > 1";
        try (ResultSet rs = statement.executeQuery(sql)) {
            if (rs.next()) {
                throw new IllegalStateException("Database integrity check failed: duplicate guest count value=" + rs.getString(1));
            }
        }
    }

    /**
     * Generic backfill only: assigns sequential display_order to rooms that have none.
     * Existing non-null values are preserved (so DB-migrated order stays as-is).
     */
    private static void backfillMissingRoomDisplayOrder(Connection connection) throws SQLException {
        if (!columnExists(connection, "rooms", "display_order")) {
            return;
        }
        int maxOrder = 0;
        try (Statement st = connection.createStatement();
             ResultSet rs = st.executeQuery("SELECT COALESCE(MAX(display_order), 0) FROM rooms WHERE display_order IS NOT NULL")) {
            if (rs.next()) {
                maxOrder = rs.getInt(1);
            }
        }
        List<String> missingIds = new ArrayList<>();
        try (Statement st = connection.createStatement();
             ResultSet rs = st.executeQuery(
                     "SELECT id FROM rooms WHERE display_order IS NULL ORDER BY resource_type, lower(name), name")) {
            while (rs.next()) {
                missingIds.add(rs.getString(1));
            }
        }
        if (missingIds.isEmpty()) {
            return;
        }
        try (var ps = connection.prepareStatement("UPDATE rooms SET display_order = ? WHERE id = ?")) {
            int order = maxOrder;
            for (String id : missingIds) {
                order++;
                ps.setInt(1, order);
                ps.setString(2, id);
                ps.addBatch();
            }
            ps.executeBatch();
        }
        log.info("Backfilled display_order for {} room(s) (generic fallback).", missingIds.size());
    }

    private static boolean columnExists(Connection connection, String table, String column) throws SQLException {
        try (ResultSet rs = connection.getMetaData().getColumns(null, null, table, column)) {
            return rs.next();
        }
    }

    private static void ensureDefaultCustomerTypes(Connection connection) throws SQLException {
        if (!tableExists(connection, "customer_types")) {
            return;
        }
        ensureCustomerType(connection, "GENIUS", 1);
        ensureCustomerType(connection, "BUSINESS", 2);
    }

    private static String ensureCustomerType(Connection connection, String name, int displayOrder) throws SQLException {
        try (var ps = connection.prepareStatement("SELECT id FROM customer_types WHERE lower(name) = lower(?)")) {
            ps.setString(1, name);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    return rs.getString(1);
                }
            }
        }
        String id = java.util.UUID.randomUUID().toString();
        try (var ps = connection.prepareStatement(
                "INSERT INTO customer_types (id, name, active, display_order) VALUES (?, ?, 1, ?)")) {
            ps.setString(1, id);
            ps.setString(2, name);
            ps.setInt(3, displayOrder);
            ps.executeUpdate();
        }
        log.info("Created default customer type '{}'.", name);
        return id;
    }

    private static void ensureDefaultBookingAgencies(Connection connection) throws SQLException {
        if (!tableExists(connection, "booking_agencies")) {
            return;
        }
        ensureBookingAgency(connection, "abnb", "AirBnB", 1);
        ensureBookingAgency(connection, "bookingcom", "Booking.com", 2);
        ensureBookingAgency(connection, "walkin", "Walk-in", 3);
        ensureBookingAgency(connection, "closed", "Closed", 4);
    }

    private static void ensureBookingAgency(Connection connection, String id, String name, int displayOrder) throws SQLException {
        try (var ps = connection.prepareStatement("SELECT id FROM booking_agencies WHERE id = ? OR lower(name) = lower(?)")) {
            ps.setString(1, id);
            ps.setString(2, name);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    return;
                }
            }
        }
        try (var ps = connection.prepareStatement(
                "INSERT INTO booking_agencies (id, name, active, display_order) VALUES (?, ?, 1, ?)")) {
            ps.setString(1, id);
            ps.setString(2, name);
            ps.setInt(3, displayOrder);
            ps.executeUpdate();
        }
        log.info("Created default booking agency '{}'.", name);
    }

    private static void ensureDefaultGuestCountOptions(Connection connection) throws SQLException {
        if (!tableExists(connection, "guest_count_options")) {
            return;
        }
        for (int i = 1; i <= 6; i++) {
            ensureGuestCountOption(connection, i, i);
        }
    }

    private static void ensureGuestCountOption(Connection connection, int value, int displayOrder) throws SQLException {
        try (var ps = connection.prepareStatement("SELECT id FROM guest_count_options WHERE value = ?")) {
            ps.setInt(1, value);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    return;
                }
            }
        }
        String id = java.util.UUID.randomUUID().toString();
        try (var ps = connection.prepareStatement(
                "INSERT INTO guest_count_options (id, value, label, active, display_order) VALUES (?, ?, ?, 1, ?)")) {
            ps.setString(1, id);
            ps.setInt(2, value);
            ps.setString(3, value + "P");
            ps.setInt(4, displayOrder);
            ps.executeUpdate();
        }
        log.info("Created default guest count option '{}'.", value);
    }

    private static void backfillGuestCountOptionLabels(Connection connection) throws SQLException {
        if (!tableExists(connection, "guest_count_options") || !columnExists(connection, "guest_count_options", "label")) {
            return;
        }
        try (var ps = connection.prepareStatement(
                "UPDATE guest_count_options SET label = CAST(value AS TEXT) || 'P' WHERE label IS NULL OR trim(label) = ''")) {
            int updated = ps.executeUpdate();
            if (updated > 0) {
                log.info("Backfilled labels for {} guest count option(s).", updated);
            }
        }
    }

    private static boolean tableExists(Connection connection, String table) throws SQLException {
        try (ResultSet rs = connection.getMetaData().getTables(null, null, table, null)) {
            return rs.next();
        }
    }
}
