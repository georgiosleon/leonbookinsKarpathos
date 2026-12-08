package com.leonsoft.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.context.event.EventListener;
import org.springframework.security.authentication.event.AbstractAuthenticationFailureEvent;
import org.springframework.security.authentication.event.AuthenticationSuccessEvent;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Simple in-memory login throttling for single-instance deployments.
 * Limits repeated failed login attempts by IP + username.
 */
@Component
public class LoginRateLimiter extends OncePerRequestFilter {

    private static final int MAX_FAILURES = 10;
    private static final Duration WINDOW = Duration.ofMinutes(15);
    private static final Duration BLOCK = Duration.ofMinutes(15);

    private final Map<String, Attempt> attempts = new ConcurrentHashMap<>();

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !("POST".equalsIgnoreCase(request.getMethod()) && "/login".equals(request.getServletPath()));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String key = key(request.getRemoteAddr(), request.getParameter("username"));
        Attempt attempt = attempts.get(key);
        if (attempt != null && attempt.isBlocked(Instant.now())) {
            response.setStatus(429);
            response.setContentType("text/plain;charset=UTF-8");
            response.getWriter().write("Too many login attempts. Please wait and try again.");
            return;
        }
        filterChain.doFilter(request, response);
    }

    @EventListener
    public void onFailure(AbstractAuthenticationFailureEvent event) {
        HttpServletRequest request = currentRequest();
        if (request == null) return;
        String username = event.getAuthentication() == null ? request.getParameter("username") : String.valueOf(event.getAuthentication().getName());
        String key = key(request.getRemoteAddr(), username);
        attempts.compute(key, (k, existing) -> {
            Attempt a = existing == null ? new Attempt() : existing;
            a.recordFailure(Instant.now());
            return a;
        });
    }

    @EventListener
    public void onSuccess(AuthenticationSuccessEvent event) {
        HttpServletRequest request = currentRequest();
        if (request == null) return;
        String username = event.getAuthentication() == null ? request.getParameter("username") : event.getAuthentication().getName();
        attempts.remove(key(request.getRemoteAddr(), username));
    }

    private static HttpServletRequest currentRequest() {
        RequestAttributes attrs = RequestContextHolder.getRequestAttributes();
        if (attrs instanceof ServletRequestAttributes sra) {
            return sra.getRequest();
        }
        return null;
    }

    private static String key(String ip, String username) {
        return normalize(ip) + "|" + normalize(username);
    }

    private static String normalize(String value) {
        if (value == null) return "";
        return value.trim().toLowerCase(java.util.Locale.ROOT);
    }

    private static final class Attempt {
        int failures;
        Instant windowStart = Instant.now();
        Instant blockedUntil;

        synchronized void recordFailure(Instant now) {
            if (blockedUntil != null && now.isAfter(blockedUntil)) {
                blockedUntil = null;
                failures = 0;
                windowStart = now;
            }
            if (windowStart.plus(WINDOW).isBefore(now)) {
                failures = 0;
                windowStart = now;
            }
            failures++;
            if (failures >= MAX_FAILURES) {
                blockedUntil = now.plus(BLOCK);
            }
        }

        synchronized boolean isBlocked(Instant now) {
            if (blockedUntil == null) return false;
            if (now.isAfter(blockedUntil)) {
                blockedUntil = null;
                failures = 0;
                windowStart = now;
                return false;
            }
            return true;
        }
    }
}
