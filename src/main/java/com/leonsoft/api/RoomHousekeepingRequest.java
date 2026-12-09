package com.leonsoft.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record RoomHousekeepingRequest(
        @NotBlank @Pattern(regexp = "CLEAN|DIRTY|INSPECTED") String housekeepingStatus) {
}
