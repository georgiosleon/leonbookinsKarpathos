package com.leonsoft.models;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

/**
 * Single category catalog shared by booking costs (booking_costs) and property
 * expenses (expenses). Keeping both ledgers on the same IDs prevents category
 * mismatches in Profit reports and makes duplicate detection possible.
 */
public record ExpenseCategoryOption(String id, String label, String emoji) {

    public static final List<ExpenseCategoryOption> ALL = List.of(
            new ExpenseCategoryOption("COMMISSION", "Commission/Platform", "💻"),
            new ExpenseCategoryOption("CLEANING", "Cleaning", "🧹"),
            new ExpenseCategoryOption("EXTRA_CLEANING", "Extra cleaning", "🧽"),
            new ExpenseCategoryOption("LAUNDRY", "Laundry", "🧺"),
            new ExpenseCategoryOption("SUPPLIES", "Supplies", "🧴"),
            new ExpenseCategoryOption("MAINTENANCE", "Maintenance / Repairs", "🔧"),
            new ExpenseCategoryOption("UTILITIES", "Utilities", "💡"),
            new ExpenseCategoryOption("PLATFORM_FEE", "Platform fee", "💻"),
            new ExpenseCategoryOption("TAXES", "Taxes", "🧾"),
            new ExpenseCategoryOption("OTHER", "Other", "📦")
    );

    public static Optional<ExpenseCategoryOption> find(String id) {
        if (id == null || id.isBlank()) return Optional.empty();
        String normalized = id.trim().toUpperCase(Locale.ROOT);
        return ALL.stream().filter(o -> o.id.equals(normalized)).findFirst();
    }

    public static boolean isValid(String id) {
        return find(id).isPresent();
    }

    public static String labelFor(String id) {
        return find(id).map(o -> o.emoji + " " + o.label).orElse(id);
    }

    public static String normalizedId(String id) {
        if (id == null || id.isBlank()) return null;
        String trimmed = id.trim().toUpperCase(Locale.ROOT);
        return isValid(trimmed) ? trimmed : null;
    }

    /** Booking-cost categories that overlap semantically with an expense category. */
    public static Set<String> equivalentCostCategories(String expenseCategoryId) {
        String id = normalizedId(expenseCategoryId);
        if (id == null) return Set.of();
        return switch (id) {
            case "CLEANING", "EXTRA_CLEANING" -> Set.of("CLEANING", "EXTRA_CLEANING");
            case "COMMISSION", "PLATFORM_FEE" -> Set.of("COMMISSION", "PLATFORM_FEE");
            case "LAUNDRY" -> Set.of("LAUNDRY");
            case "SUPPLIES" -> Set.of("SUPPLIES");
            case "MAINTENANCE" -> Set.of("MAINTENANCE");
            case "UTILITIES" -> Set.of("UTILITIES");
            case "TAXES" -> Set.of("TAXES");
            case "OTHER" -> Set.of("OTHER");
            default -> Set.of();
        };
    }
}
