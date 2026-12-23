package com.leonsoft.models;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

public record ExpenseCategoryOption(String id, String label, String emoji) {

    public static final List<ExpenseCategoryOption> ALL = List.of(
            new ExpenseCategoryOption("CLEANING", "Cleaning", "🧹"),
            new ExpenseCategoryOption("MAINTENANCE", "Maintenance / Repairs", "🔧"),
            new ExpenseCategoryOption("UTILITIES", "Utilities", "💡"),
            new ExpenseCategoryOption("SUPPLIES", "Supplies", "🧴"),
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
}
