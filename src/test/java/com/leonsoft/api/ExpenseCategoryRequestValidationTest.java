package com.leonsoft.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;

class ExpenseCategoryRequestValidationTest {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void acceptsKnownTypesAndNullType() {
        assertTrue(validator.validate(new ExpenseCategoryRequest("Cleaning", "MAINTENANCE", true, 1)).isEmpty());
        assertTrue(validator.validate(new ExpenseCategoryRequest("Misc", null, true, null)).isEmpty());
    }

    @Test
    void rejectsUnknownType() {
        assertEquals(1, validator.validate(new ExpenseCategoryRequest("Cleaning", "BOGUS", true, 1)).size());
    }
}
