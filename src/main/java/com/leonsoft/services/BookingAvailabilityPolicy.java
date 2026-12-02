package com.leonsoft.services;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

@Component
public class BookingAvailabilityPolicy {

    private final Environment environment;

    public BookingAvailabilityPolicy(Environment environment) {
        this.environment = environment;
    }

    public boolean preventsOverlap(String resourceType) {
        if (resourceType == null || resourceType.isBlank()) {
            return true;
        }
        return environment.getProperty(
                "booking.availability." + resourceType + ".prevent-overlap",
                Boolean.class,
                true);
    }

    public Map<String, Boolean> settings() {
        Map<String, Boolean> settings = new LinkedHashMap<>();
        for (String type : com.leonsoft.models.BookingResourceType.all()) {
            settings.put(type, preventsOverlap(type));
        }
        return settings;
    }
}
