package com.leonsoft.api;

import com.leonsoft.config.CustomErrorHandler;
import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.webmvc.error.ErrorController;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Explicit Spring Boot error endpoint. Returns the real error status and a
 * generic, non-sensitive body instead of masking every error as success, and
 * never exposes stack traces or exception messages.
 */
@RestController
@Slf4j
public class ErrorRestController implements ErrorController {

    private static final String ERROR_PATH = "/error";

    @RequestMapping(ERROR_PATH)
    public ResponseEntity<CustomErrorHandler.ApiError> error(HttpServletRequest request) {
        int status = errorStatus(request);
        HttpStatus httpStatus = HttpStatus.resolve(status);
        boolean clientError = httpStatus != null && httpStatus.is4xxClientError();

        String error = httpStatus != null ? httpStatus.getReasonPhrase() : "Error";
        String message;
        String code;
        if (status == HttpStatus.NOT_FOUND.value()) {
            message = "Not found.";
            code = "NOT_FOUND";
        } else if (clientError) {
            message = "Request failed.";
            code = "REQUEST_FAILED";
        } else {
            message = "Unexpected server error.";
            code = "INTERNAL_SERVER_ERROR";
        }

        String path = errorPath(request);
        return ResponseEntity.status(status)
              .body(new CustomErrorHandler.ApiError(
                    Instant.now().toString(), status, error, code, message, path));
    }

    private int errorStatus(HttpServletRequest request) {
        Object attribute = request.getAttribute(RequestDispatcher.ERROR_STATUS_CODE);
        if (attribute instanceof Integer status) {
            return status;
        }
        if (attribute instanceof String statusText) {
            try {
                return Integer.parseInt(statusText);
            } catch (NumberFormatException ignored) {
                return HttpStatus.INTERNAL_SERVER_ERROR.value();
            }
        }
        return HttpStatus.INTERNAL_SERVER_ERROR.value();
    }

    private String errorPath(HttpServletRequest request) {
        Object errorUri = request.getAttribute(RequestDispatcher.ERROR_REQUEST_URI);
        if (errorUri instanceof String uri && !uri.isBlank()) {
            return uri;
        }
        String requestUri = request.getRequestURI();
        return requestUri == null ? "" : requestUri;
    }
}
