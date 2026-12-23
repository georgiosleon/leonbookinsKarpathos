package com.leonsoft.api;
import java.math.BigDecimal;
public record PassThroughSuggestionResponse(String name, BigDecimal amount, String note, String sourceRuleId) {}
