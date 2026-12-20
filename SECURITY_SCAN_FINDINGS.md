# Security Scan Findings (Spring Boot + React)

Date: 2026-12-20  
Scope: quick code/config scan for this app's use case (major issues only).  
Code areas reviewed: `SecurityConfig`, login rate limiter, CSRF/session config, controllers/repos, error handling, diagnostics, frontend rendering.

## Baseline (OK)
- Deny-by-default authorization (`anyRequest().denyAll()`), role-based endpoint rules.
- CSRF enabled for unsafe methods (cookie token repo; SPA double-submit pattern).
- No raw SQL/concatenation found (Spring Data/JPA + fixed JPQL parameters).
- No `dangerouslySetInnerHTML` / `eval` in frontend; timeline tooltip escapes values.
- Password hashes not exposed by API (`UserResponse` has no password field); BCrypt used.
- Error responses do not leak stack traces/messages.
- Diagnostics/support bundle endpoints are admin-only and redact sensitive values.
- Session cookie: `HttpOnly` + `SameSite=Lax`; actuator limited to `health,info` and admin-only.

## Major Findings

### 1. Known default seed credentials can be live outside `prod` (HIGH)
**Evidence**
- `src/main/java/com/leonsoft/config/DatabaseInitializer.java`
  - Creates default admin/operator/guest accounts.
  - Rejects short/default seed passwords only when active profile is `prod`; outside `prod` it logs a warning and continues.
  - Built-in default seed password is `1qaz2wsx3edc` unless overridden by env.
- `src/main/resources/application.properties`
  - `spring.profiles.active=dev` (default).

**Impact**
- If deployed without `prod` profile and without explicit `APP_*_PASSWORD` values, the app can start with known credentials.

**Minimal action for real deployments**
- Set `SPRING_PROFILES_ACTIVE=prod`.
- Set strong `APP_ADMIN_PASSWORD`, `APP_OPERATOR_PASSWORD`, `APP_GUEST_PASSWORD`.
- Consider failing startup on default passwords in all non-local profiles.

### 2. Secure session cookie defaults to off (MAJOR when using HTTPS)
**Evidence**
- `src/main/resources/application.properties`
  - `server.servlet.session.cookie.secure=${SESSION_COOKIE_SECURE:false}`

**Impact**
- On HTTPS deployments, if `SESSION_COOKIE_SECURE` is not set to `true`, session cookies are not restricted to HTTPS transport (deployment misconfiguration risk).

**Minimal action**
- Set `SESSION_COOKIE_SECURE=true` for all HTTPS environments.
- Keep `false` only for plain local HTTP/LAN use where HTTPS is not used.

## Not Major (defer)
- CSRF cookie is non-HttpOnly by design for SPA double-submit pattern (acceptable here).
- Login throttling is in-memory (acceptable for single-instance/standalone deployment).
- No CSP header configured (hardening improvement, not a confirmed major exploit path in current code).

## Conclusion
No other major code-level authz/CSRF/XSS/SQLi issue stood out in this quick scan. Main real risk is deployment configuration: profile/passwords and secure-cookie setting.
