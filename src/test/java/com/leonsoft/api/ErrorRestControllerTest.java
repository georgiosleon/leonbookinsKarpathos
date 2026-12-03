package com.leonsoft.api;

import com.leonsoft.config.CustomErrorHandler;
import jakarta.servlet.RequestDispatcher;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

class ErrorRestControllerTest {

    private final ErrorRestController controller = new ErrorRestController();

    @Test
    void directCallWithoutErrorAttributesReturnsGenericServerError() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/error");
        ResponseEntity<CustomErrorHandler.ApiError> response = controller.error(request);
        assertEquals(500, response.getStatusCode().value());
        assertEquals("INTERNAL_SERVER_ERROR", response.getBody().code());
        assertEquals("Unexpected server error.", response.getBody().message());
        assertEquals("/error", response.getBody().path());
    }

    @Test
    void errorDispatchPreservesStatusAndOriginalPath() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/error");
        request.setAttribute(RequestDispatcher.ERROR_STATUS_CODE, 500);
        request.setAttribute(RequestDispatcher.ERROR_REQUEST_URI, "/api/v1/booking/getAll");
        request.setAttribute(RequestDispatcher.ERROR_MESSAGE, "sensitive database detail");
        ResponseEntity<CustomErrorHandler.ApiError> response = controller.error(request);
        assertEquals(500, response.getStatusCode().value());
        assertEquals("/api/v1/booking/getAll", response.getBody().path());
        assertFalse(response.getBody().message().contains("sensitive"));
        assertEquals("Unexpected server error.", response.getBody().message());
    }

    @Test
    void notFoundStatusIsPreserved() {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/error");
        request.setAttribute(RequestDispatcher.ERROR_STATUS_CODE, 404);
        request.setAttribute(RequestDispatcher.ERROR_REQUEST_URI, "/nope");
        ResponseEntity<CustomErrorHandler.ApiError> response = controller.error(request);
        assertEquals(404, response.getStatusCode().value());
        assertEquals("NOT_FOUND", response.getBody().code());
        assertEquals("Not found.", response.getBody().message());
        assertEquals("/nope", response.getBody().path());
    }
}
