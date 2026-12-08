package com.leonsoft.api;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;

class UserRequestValidationTest {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void createUserRequiresEmail() {
        CreateUserRequest request = new CreateUserRequest("alice", "password123", null, "OPERATOR", true);

        assertFalse(validator.validate(request).isEmpty());
    }

    @Test
    void updateUserRequiresEmail() {
        UpdateUserRequest request = new UpdateUserRequest("alice", null, "", "OPERATOR", true);

        assertFalse(validator.validate(request).isEmpty());
    }

    @Test
    void validUserRequestsPassValidation() {
        assertTrue(validator.validate(new CreateUserRequest("alice", "password123", "alice@test.com", "OPERATOR", true)).isEmpty());
        assertTrue(validator.validate(new UpdateUserRequest("alice", null, "alice@test.com", "ADMIN", true)).isEmpty());
    }
}
