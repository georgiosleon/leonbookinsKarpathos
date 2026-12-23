package com.leonsoft.models;

import java.util.List;
import java.util.Optional;

public record BookingAgencyOption(String id, String name, boolean active, int displayOrder) {

    public static final List<BookingAgencyOption> ALL = List.of(
            new BookingAgencyOption("direct", "Direct / Website", true, 1),
            new BookingAgencyOption("abnb", "AirBnB", true, 2),
            new BookingAgencyOption("bookingcom", "Booking.com", true, 3),
            new BookingAgencyOption("walkin", "Walk-in", true, 4),
            new BookingAgencyOption("vrbo", "Vrbo", true, 5),
            new BookingAgencyOption("expedia", "Expedia", true, 6),
            new BookingAgencyOption("agoda", "Agoda", true, 7),
            new BookingAgencyOption("tripcom", "Trip.com", true, 8),
            new BookingAgencyOption("hotelscom", "Hotels.com", true, 9),
            new BookingAgencyOption("tui", "TUI", true, 10),
            new BookingAgencyOption("jet2holidays", "Jet2holidays", true, 11)
    );

    public static Optional<BookingAgencyOption> find(String id) {
        if (id == null || id.isBlank()) return Optional.empty();
        return ALL.stream().filter(a -> a.id.equals(id)).findFirst();
    }

    public static boolean isValid(String id) {
        return find(id).isPresent();
    }

    public static String labelFor(String id) {
        return find(id).map(BookingAgencyOption::name).orElse(id);
    }
}
