package com.leonsoft.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AutofillRuleRequest(
        @NotBlank @Size(max = 120) String name,
        Boolean enabled,
        Integer priority,
        @Size(max = 60) String sourceHint,
        @Size(max = 2000) String namePattern,
        @Size(max = 2000) String checkInPattern,
        @Size(max = 2000) String checkOutPattern,
        @Size(max = 2000) String guestsPattern,
        @Size(max = 2000) String confirmationPattern,
        @Size(max = 2000) String totalPattern,
        @Size(max = 2000) String emailPattern,
        @Size(max = 2000) String notes
) {}
