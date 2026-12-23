package com.leonsoft.models;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

public record CustomerTypeOption(String id, String label, String emoji) {

    public static final List<CustomerTypeOption> ALL = List.of(
            new CustomerTypeOption("NORMAL", "Normal", "🙂"),
            new CustomerTypeOption("GENIUS", "Genius", "⭐"),
            new CustomerTypeOption("BUSINESS", "Business", "💼"),
            new CustomerTypeOption("VIP", "VIP", "👑")
    );

    public static Optional<CustomerTypeOption> find(String id) {
        if (id == null || id.isBlank()) return Optional.empty();
        String normalized = id.trim().toUpperCase(Locale.ROOT);
        return ALL.stream().filter(o -> o.id.equals(normalized)).findFirst();
    }

    public static boolean isValid(String id) {
        return find(id).isPresent();
    }

    public static String normalizedId(String id) {
        if (id == null || id.isBlank()) return null;
        String trimmed = id.trim().toUpperCase(Locale.ROOT);
        return isValid(trimmed) ? trimmed : null;
    }

    public static String labelFor(String id) {
        return find(id).map(o -> o.emoji + " " + o.label).orElse(id);
    }
}
