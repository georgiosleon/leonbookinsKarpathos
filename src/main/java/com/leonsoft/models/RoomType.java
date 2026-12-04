package com.leonsoft.models;

import java.util.List;

public final class RoomType {

    public static final String ROOMS = "rooms";

    private static final List<String> ALL_TYPES = List.of(ROOMS);

    private RoomType() {
    }

    public static boolean isSupported(String type) {
        return type != null && ALL_TYPES.contains(type);
    }

    public static List<String> all() {
        return ALL_TYPES;
    }
}
