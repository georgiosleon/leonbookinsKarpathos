# Tech Stack / Protocols (Current) and Swap-Out Options

## Current protocols / tech (from codebase)

| Area | Current protocol / tech | Where / how | Notes | Swap-out impact |
|---|---|---|---|---|
| Client ↔ app transport | HTTP/1.1 (plain) on TCP port `8080` (`server.port`); listens on `127.0.0.1` in prod profile | `application.properties`, `application-prod.properties` | No TLS in app; intended behind reverse proxy. Graceful shutdown enabled. | **Low**. Put behind Nginx/Caddy/Traefik for HTTPS (HTTP/2/TLS). Or enable Spring SSL. |
| API style | REST-style JSON over HTTP (`/api/v1/**`), Spring MVC (`spring-boot-starter-web`) | `BookingsRestController`, etc. | Not strict REST everywhere (some POST actions), but JSON resource APIs. | **Low–Medium**. Can keep API and change impl; or move to GraphQL/gRPC (higher). |
| Web UI delivery | Static SPA files served from classpath (`classpath:/public/`) by Spring static resources | `application.properties` (`spring.web.resources.static-locations`), `public/` | React/Vite build output bundled into jar. | **Low**. Can serve frontend from CDN/Nginx/S3 separately. |
| Auth | Form login (`/login`) + server-side HTTP session cookie (`JSESSIONID`), Spring Security | `SecurityConfig`, `application.properties` | Cookie: HttpOnly, SameSite=Lax, Secure configurable (`SESSION_COOKIE_SECURE`). Session timeout configurable. | **Medium**. JWT/OAuth2/OIDC possible, but requires frontend + CSRF/session model changes. |
| CSRF / browser protection | Spring CSRF token for state-changing requests; deny-by-default authorization rules | `SecurityConfig`, frontend `csrfHeaders()` | Good for session-cookie SPA. | **Medium**. If moving to stateless JWT, redesign CSRF strategy. |
| Serialization | Jackson JSON (Spring Boot default) | Spring Web / `BookingResponse` records | Dates formatted as strings (`dd/MM/uuuu`) in responses. | **Low**. Keep JSON; or swap to Gson/JSON-B (minor), Protobuf/Avro (bigger). |
| Database | SQLite file DB via JDBC (`jdbc:sqlite:bookings.db`) | `persistence-sqlite.properties`, `sqlite-jdbc` dep | Single-file local DB; `PRAGMA foreign_keys=ON`. No external DB server. | **Medium**. Easiest to PostgreSQL/MySQL; needs dialect/config/migration/testing. |
| DB access / ORM | Spring Data JPA + Hibernate ORM (`hibernate-community-dialects`, SQLite dialect) | `spring-boot-starter-data-jpa`, entities/repos | Schema managed by Hibernate `ddl-auto=update` (no Flyway/Liquibase). No declared FK constraints (by design). | **Medium**. Swap ORM (jOOQ/MyBatis/JDBC) or DB; schema management should be added (Flyway) for real migrations. |
| Transactions | Spring `@Transactional` over JPA | services/controllers as needed | Local transactions only. | **Low** if staying JVM/Spring. |
| File system (data) | SQLite DB file (`bookings.db` / `APP_DB_URL`) | persistence props/env | Main persistent data is in DB file. | Changes with DB choice. |
| File system (logs) | Logback: console + rolling audit file `logs/audit.log` (size/time rotation) | `logback.xml` | Audit logger `AUDIT` writes to file + stdout; app logs to stdout. | **Low**. Swap to JSON logs, ELK/Loki, Syslog, CloudWatch etc. |
| Logging protocol/format | SLF4J + Logback, plain text pattern layout | `logback.xml`, `logging.level.*` | Not structured JSON. | **Low**. Add logstash encoder / JSON layout. |
| PDF generation | OpenPDF (`com.github.librepdf:openpdf`) in-process | `pom.xml`, `BookingsPDFExporter`, `FinancialReportPdfService` | No external print service. | **Low–Medium**. Swap to iText/PDFBox/flying-saucer or HTML->PDF service. |
| Observability | Spring Boot Actuator `health,info` over HTTP | `application.properties`, `SecurityConfig` | Exposed endpoints restricted to ADMIN. | **Low**. Add Prometheus/OpenTelemetry. |
| Build/runtime | Java 25, Spring Boot 4.1.2, Maven; embedded servlet container (Tomcat via Boot) | `pom.xml` | Single runnable jar. | **Medium**. Changing runtime/framework is a rewrite; changing Java version is easier. |
| Frontend stack | React 19 + Vite + i18next; fetch/XHR to same-origin `/api` | `frontend/` | No GraphQL/WebSocket. | **Low–Medium** depending on target. |
| External integrations | **None found** (no SMTP/mail, no WebSocket, no S3, no external HTTP client, no message broker) | code search | Self-contained app. | N/A. |

## Swap-out options (practical)

| If you want to swap… | Good target | Why | Main work |
|---|---|---|---|
| SQLite (local file DB) | **PostgreSQL** (best default), MySQL/MariaDB | Multi-user concurrency, backups, networked deployment, tooling | Change datasource/driver/dialect; add Flyway migrations; test date/time/decimal/locking; review `ddl-auto=update`; adjust backup/ops. |
| Hibernate/JPA | **jOOQ** or **MyBatis** (or plain JDBC) | More SQL control/perf transparency | Rewrite repositories/queries/mappings; keep service/API contracts. Biggest code churn. |
| Spring MVC REST | Keep REST, or **Spring GraphQL** / gRPC | GraphQL for flexible UI queries; gRPC for service-to-service | API contract redesign + client changes (gRPC biggest). Usually not needed here. |
| Session cookie auth | **OIDC/OAuth2** (Keycloak/Auth0/Azure AD) or stateless JWT | SSO / external identity | SecurityConfig, login flow, frontend token handling, CSRF/trust model, role mapping. |
| Plain HTTP behind proxy | **HTTPS/TLS at reverse proxy** (recommended) | Standard, simple cert management | Nginx/Caddy config; set `SESSION_COOKIE_SECURE=true`; trust forwarded headers if needed. |
| Logback text files | **Structured JSON logs** + Loki/ELK/Cloud logs | Searchable ops/audit/metrics | Logback encoder/config; keep AUDIT event shape; ship logs. |
| Embedded static SPA serving | **Nginx/CDN frontend + API backend** | Independent deploy/scale/caching | CORS/config, API base URL, build pipeline. |
| OpenPDF | **PDFBox** / iText / HTML+Chromium renderer | Better layout/control or licensing preference | Rewrite PDF exporters; verify Greek fonts/output. |
| Spring Boot/Java monolith | **Node/NestJS**, **.NET**, **Go**, etc. | Team/stack preference | Full rewrite. Easiest only if also redesigning DB/API; keep API contract to reduce frontend rewrite. |

## Recommended “modern but low-risk” evolution (if swapping)

1. **Keep**: Spring Boot + JSON REST + session auth + SPA (fits this app).
2. **Swap first**: SQLite → **PostgreSQL** + add **Flyway** (biggest operational win).
3. **Add**: reverse-proxy **HTTPS**, structured JSON logs, metrics (Prometheus).
4. **Only later**: OIDC/JWT or frontend/backend split deployment if needed.

This gives a safer tech-stack upgrade without rewriting the working business logic (booking math, financial ledger, reports).
