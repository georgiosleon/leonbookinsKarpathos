package com.leonsoft.models;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public final class AssetType {
    public static final String ROOMS = "rooms";
    public static final String BOATS = "boats";
    public static final String BIKES = "bikes";

    public record Descriptor(String id, String label, String emoji, boolean preventOverlap,
                             boolean housekeeping, boolean statutoryReports) {}

    private static final List<Descriptor> ALL = List.of(
            new Descriptor(ROOMS, "Room", "🏠", true, true, true),
            new Descriptor(BOATS, "Boat", "⛵", true, false, false),
            new Descriptor(BIKES, "Bike", "🚲", true, false, false)
    );
    private static final Map<String, Descriptor> BY_ID = ALL.stream()
            .collect(java.util.stream.Collectors.toUnmodifiableMap(Descriptor::id, d -> d));
    private static final Set<String> IDS = Set.copyOf(BY_ID.keySet());

    private AssetType() {}

    public static boolean isSupported(String type) {
        return type != null && IDS.contains(type.trim().toLowerCase(Locale.ROOT));
    }

    public static String normalize(String type) {
        if (type == null || type.isBlank()) return ROOMS;
        String normalized = type.trim().toLowerCase(Locale.ROOT);
        return IDS.contains(normalized) ? normalized : null;
    }

    public static Descriptor get(String type) {
        String normalized = normalize(type);
        return normalized == null ? null : BY_ID.get(normalized);
    }

    public static List<Descriptor> all() { return ALL; }

    public static List<String> ids() { return ALL.stream().map(Descriptor::id).toList(); }
}
