package com.leonsoft.models;

import java.util.List;

public final class BookingResourceType {

    public static final String ROOMS = "rooms";

    private static final List<String> ALL_TYPES = List.of(ROOMS);

    private BookingResourceType() {
    }

    public static boolean isSupported(String type) {
        return type != null && ALL_TYPES.contains(type);
    }

    public static List<String> all() {
        return ALL_TYPES;
    }
}
