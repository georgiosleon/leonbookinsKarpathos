package com.leonsoft.api;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class ExpenseRequestValidationTest {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void acceptsValidRequest() {
        ExpenseRequest request = new ExpenseRequest("room-1", null, null, LocalDate.of(2026, 1, 15),
                new BigDecimal("0.0"), "Vendor", "Note");
        assertTrue(validator.validate(request).isEmpty());
    }

    @Test
    void rejectsMissingRequiredFields() {
        ExpenseRequest request = new ExpenseRequest(" ", null, null, null, null, null, null);
        assertFalse(validator.validate(request).isEmpty());
    }

    @Test
    void rejectsNegativeAmountAndOversizedFields() {
        ExpenseRequest request = new ExpenseRequest("room-1", null, null, LocalDate.of(2026, 1, 15),
                new BigDecimal("-0.01"), "v".repeat(121), "n".repeat(2001));
        assertTrue(validator.validate(request).size() >= 3);
    }
}
