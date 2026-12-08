package com.leonsoft.api;

import com.leonsoft.models.GuestCountOption;

public record GuestCountOptionResponse(String id, Integer value, String label, boolean active, Integer displayOrder) {
    public static GuestCountOptionResponse from(GuestCountOption option) {
        String label = option.getLabel();
        if (label == null || label.isBlank()) {
            label = option.getValue() == null ? "" : option.getValue() + "P";
        }
        return new GuestCountOptionResponse(option.getId(), option.getValue(), label, option.isActive(), option.getDisplayOrder());
    }
}
