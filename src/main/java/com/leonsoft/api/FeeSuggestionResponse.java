package com.leonsoft.api;

import java.math.BigDecimal;

public record FeeSuggestionResponse(String name, BigDecimal amount, String note, String sourceRuleId, String category, String lineKind) {
}
