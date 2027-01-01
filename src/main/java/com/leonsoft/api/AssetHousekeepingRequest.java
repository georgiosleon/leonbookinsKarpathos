package com.leonsoft.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record AssetHousekeepingRequest(
        @NotBlank @Pattern(regexp = "CLEAN|DIRTY") String housekeepingStatus) {
}
