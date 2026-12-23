package com.leonsoft.models;

import java.util.List;

public record GuestCountOptionValue(int value, String label, String emoji) {

    public static final List<GuestCountOptionValue> ALL = List.of(
            new GuestCountOptionValue(1, "1P", "👤"),
            new GuestCountOptionValue(2, "2P", "👥"),
            new GuestCountOptionValue(3, "3P", "👨‍👩‍👦"),
            new GuestCountOptionValue(4, "4P", "👨‍👩‍👧‍👦"),
            new GuestCountOptionValue(5, "5P", "🧑‍🤝‍🧑"),
            new GuestCountOptionValue(6, "6P", "🏘️")
    );

    public static boolean isValid(int value) {
        return ALL.stream().anyMatch(o -> o.value == value);
    }

    public static String labelFor(int value) {
        return ALL.stream().filter(o -> o.value == value).findFirst()
                .map(o -> o.emoji + " " + o.label)
                .orElse(String.valueOf(value));
    }
}
