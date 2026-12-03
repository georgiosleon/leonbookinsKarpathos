# AI Agent Onboarding — Leon Bookings (Karpathos)

> **Purpose:** Fast, repo-specific context for AI coding agents working on Leon Bookings.  
> **Source of truth:** code and tests first; docs can lag. Verify claims against the files referenced here.  
> **Operational context:** small self-hosted product for SME customers (initially Greece/Greek islands), ~€200 one-off license, target support scale ~100 independent installations.  
> **Last reviewed:** 2026-12-02.

## 0. Current project state (snapshot)

- **Product:** single-process, offline-first booking planner for managed resources (internal resource type id is `rooms`, presented in UI as Resources). Rooms/cars/tables split was removed; old cars/tables data removed from working DBs by migration/simplification work.
- **Booking resources:** `booking_resources` has `id, resource_type, name, active, rental_tax_per_night, notes` (V14 rebuild). Notes are optional rich text (HTML stored as string). No registration number/property address/tax category fields.
- **Licensing:** offline signed Ed25519 key bound to `installId`. License payload/status includes `allowedResourceTypes`; backend is authoritative. Current supported resource type is `rooms` only; verifier rejects unsupported types. No backward compatibility for old license payloads missing `allowedResourceTypes`.
- **Frontend:** React 19 + Vite SPA served by Spring Boot. Query-param routing (`/?type=rooms`, `?page=reports`, `?page=resources`). Resources page hides resource type and edits name/rental tax/notes/active.
- **DB:** SQLite + Flyway, Hibernate `validate`. V14 is latest resource-notes cleanup. Keep migrations forward-only.
- **Known simplification debt:** some legacy artifacts may remain (old static html/assets, i18n keys, rooms-only/cars assumptions in tooling/docs/config). Verify before relying on them.

## 1. Guardrails (read before acting)

- **Do not commit/push, delete data, or change licensing/security behavior without explicit user confirmation.**
- **Do not expose secrets or customer data.** `.env`, real passwords, private license keys, `bookings*.db`, backups, and support bundles may contain sensitive data. `*.db`, `*.sqlite3*`, `backups/`, and `.env` are gitignored.
- **Never use dev license bypass/signing material in production.** Prod requires `APP_LICENSE_PUBLIC_KEY` and rejects bypass/dev fallback; see [`LicenseService`](../src/main/java/com/leonsoft/services/LicenseService.java) and [`LicenseVerifier`](../src/main/java/com/leonsoft/services/licensing/LicenseVerifier.java).
- **Treat SQLite as a live local file.** Stop the app before restore; do not share a live DB over network share; prefer encrypted backups.
- **Prefer targeted changes.** This is a shipped product with manual install/update flows; avoid speculative refactors.

## 2. Mental model

Leon Bookings is a **single-process, offline-first booking planner** (rooms/cars) for small rental businesses.

```text
Browser SPA (React/Vite, same origin)
  -> /api/v1/* Spring MVC controllers
  -> Spring Security (session + CSRF + roles)
  -> Services (booking rules, reports, licensing, audit, support)
  -> Spring Data JPA repositories
  -> SQLite (local file, Flyway migrations)
```

Key facts:
- **Stack:** Java 25, Spring Boot 4.1.2, Spring MVC/Security/JPA/Validation/Actuator/Flyway, SQLite, OpenPDF, React 19 + Vite 6 + i18next, vis-timeline. See [`pom.xml`](../pom.xml), [`frontend/package.json`](../frontend/package.json).
- **Roles:** `ADMIN`, `OPERATOR`, `GUEST`. Security is deny-by-default in [`SecurityConfig`](../src/main/java/com/leonsoft/config/SecurityConfig.java).
- **License gate:** fresh installs require ADMIN activation before normal use; enforcement in [`LicenseEnforcementFilter`](../src/main/java/com/leonsoft/config/LicenseEnforcementFilter.java).
- **No multi-tenancy, no built-in HTTPS, no auto-update, no fleet telemetry.**

## 3. Key paths

| Area | Path | Notes |
|---|---|---|
| App entry / DB CLI dispatch | [`src/main/java/com/leonsoft/Application.java`](../src/main/java/com/leonsoft/Application.java) | `db backup|restore` runs before Spring starts |
| REST API | [`src/main/java/com/leonsoft/api/`](../src/main/java/com/leonsoft/api/) | `/api/v1/*` controllers + DTOs; only supported API prefix |
| Config/security | [`src/main/java/com/leonsoft/config/`](../src/main/java/com/leonsoft/config/) | Security, license filter, DB/init, MVC/SPA, validation |
| Business logic | [`src/main/java/com/leonsoft/services/`](../src/main/java/com/leonsoft/services/) | Booking rules, overlap, reports, resources, users, audit, support, licensing |
| Domain/persistence | [`models/`](../src/main/java/com/leonsoft/models/), [`repositories/`](../src/main/java/com/leonsoft/repositories/), [`db/migration/`](../src/main/resources/db/migration/) | Flyway V1–V12, `ddl-auto=validate`, money cents, ISO dates |
| Frontend | [`frontend/src/`](../frontend/src/) | Query-param routing, `bookingApi.js`, `bookingLogic.js`, reports/resources/users components |
| Generated FE assets | [`src/main/resources/public/react-assets/`](../src/main/resources/public/react-assets/) | Gitignored Vite output; regenerated by Maven/frontend build |
| Release docs | [`docs/RELEASE_CHECKLIST.md`](../docs/RELEASE_CHECKLIST.md) | Manual release gates |
| Existing deep docs | [`README.md`](../README.md), [`docs/ONBOARDING.md`](../docs/ONBOARDING.md), [`docs/application-deep-dive.md`](../docs/application-deep-dive.md) | Human-oriented detail; check for drift |

## 4. Local dev commands

```sh
# Dev run (builds frontend via Maven generate-resources)
./mvnw generate-resources spring-boot:run

# Backend tests / package / quality
./mvnw test
./mvnw package
./mvnw -Pquality verify

# Frontend (Node 22+; Maven also manages pinned Node/npm)
cd frontend && npm ci
npm test
npm run build
node scripts/check-translations.js

# Docker (copy .env.example -> .env; set strong passwords; keep APP_LICENSE_PUBLIC_KEY)
docker compose up --build -d

# Offline encrypted DB backup/restore (stop app before restore)
java -jar target/leonbookinsKarpathos-2.0.2.jar db backup --encrypt
java -jar target/leonbookinsKarpathos-2.0.2.jar db restore --database ./bookings.db --input ./backups/<file>.sqlite3.enc
```

Notes:
- Default dev profile binds loopback and bypasses license for convenience; prod does not. Do not treat dev bypass as production behavior.
- Maven frontend plugin uses pinned Node/npm; `generate-resources` is required before running from source if assets are missing.
- `README.md` and `docs/ONBOARDING.md` contain additional verified commands and troubleshooting context.

## 5. Release / install / update flow

### Current reality
- **No auto-update.** Customers receive new packages/JARs manually.
- **Release gate:** use [`docs/RELEASE_CHECKLIST.md`](../docs/RELEASE_CHECKLIST.md). Automated checks are necessary, not sufficient; manual sign-offs include backup/restore drill, anonymized upgrade smoke, platform smoke, i18n review, support-bundle review.

### Standard customer update sequence (all deployment modes)
1. Stop application.
2. Create encrypted backup outside app folder; store passphrase separately.
3. Install/replace app package or image; keep same DB path/volume.
4. Start app; Flyway migrates schema on startup.
5. Smoke test: login, license status, booking CRUD, resource list, report export, support bundle/app-info.
6. Keep old package + backup until verified.

**Rollback:** there is no DB downgrade path. Restore pre-upgrade/encrypted backup and run the previous app version.

## 6. FE / BE / DB change rules

| Layer | How it ships | Rule |
|---|---|---|
| Frontend | Built by Vite and bundled into Spring Boot static resources | Ship FE+BE together. Keep query-param routing/API usage compatible with backend. |
| Backend/API | Same Spring Boot app, `/api/v1` controllers | Do not silently break `/api/v1`. Breaking changes require a new major path (e.g. `/api/v2`) and migration plan. |
| Database | SQLite + Flyway migrations, Hibernate validates schema | Forward-only migrations only. Assume old customer data exists. Test migration on anonymized V1-baselined/current copy; never rely on manual DB edits in the field. |

When changing behavior:
- **DB change:** add Flyway migration; update entities/repositories/services/tests; document upgrade/rollback; run backup/restore drill.
- **BE change:** update DTO validation, service rules, security rules, tests, and API docs as needed.
- **FE change:** update API client, i18n catalogs/placeholders, UI tests, and check docs/screens if user-facing.
- **Cross-cutting:** keep diagnostics/support-bundle fields useful but avoid adding secrets/PII.

## 7. Licensing / install / support at scale (~100 customers)

### Licensing model
- Offline signed Ed25519 key, bound to local `installId`; activation stored in DB; perpetual/no expiry/revocation/transfer workflow in current code.
- `prod` profile requires explicit production public key and rejects bypass/dev key.
- Desktop launcher bakes production public key and forces `prod` + `APP_LICENSE_BYPASS=false`.
- For 100 customers, license issuance is an **ops process**: collect install ID, sign with private key kept outside repo, deliver key securely, track issuance/support entitlement.

### Support model
- Support bundle endpoint: `/api/v1/support-bundle` (authenticated). Contains `diagnostics.txt` and `app-info.json`.
- Diagnostics include version/build ID, deployment type, profiles, Java/OS, schema version, license state, install ID, and best-effort sanitized log tail. **Review before sharing**; redaction is regex-based and not a PII guarantee.
- No remote management. Support relies on reproducible reports, support bundles, version/build IDs, and customer-run backup/update procedures.

### SME/Greek-islands realities
- Offline-first is a strength; intermittent connectivity makes manual updates and local backups plausible.
- Field risk is operational: wrong DB folder, skipped backups, shared live DB, untrusted LAN exposure, unsigned installer warnings, and version fragmentation across customers.

## 8. Specific risks / watchlist

| Risk | Why it matters | Where to look |
|---|---|---|
| Manual updates, no fleet visibility | 100 customers can drift across versions; security/bug fixes may not be applied | [`docs/RELEASE_CHECKLIST.md`](../docs/RELEASE_CHECKLIST.md) |
| Manual license ops scaling | Install ID/key issuance/reissue/transfer are process-heavy; no central entitlement system | [`LicenseService`](../src/main/java/com/leonsoft/services/LicenseService.java), [`tools/LicenseSigner.java`](../tools/LicenseSigner.java) |
| SQLite operational fragility | Wrong path/volume, deleted files, power loss, or network-share misuse can lose data | [`DatabaseCli`](../src/main/java/com/leonsoft/cli/DatabaseCli.java), README backup sections |
| Support bundle PII/redaction limits | Best-effort masking only; install ID and personal data may remain | [`ApplicationSupportService`](../src/main/java/com/leonsoft/services/ApplicationSupportService.java) |
| No DB downgrade path | Bad migration or bad upgrade needs restore + previous app version | Flyway migrations, release checklist |
| Advisory quality gates / manual release sign-offs | Easy to ship regressions if checklist discipline slips | [`pom.xml`](../pom.xml) quality profile, CI, release checklist |

## 9. Short task checklist (support/sell direction, no dev yet)

- [ ] Define support/release operating model: supported OS matrix, current+previous release policy, update cadence, support channels, €200 one-off scope, post-12-month support terms.
- [ ] Create license-ops runbook: private key custody/backup, install ID intake, signing/delivery, reissue/transfer/lost-key policy, customer entitlement records.
- [x] Create customer install/update/rollback checklist template: [`INSTALL_UPDATE_ROLLBACK_CHECKLIST.md`](INSTALL_UPDATE_ROLLBACK_CHECKLIST.md). Still needs per-customer adoption and support-process ownership.
- [ ] Standardize release artifact process: `vX.Y.Z` tags, checksums, build IDs, release notes, per-OS package build/smoke evidence.
- [ ] Run a pre-scale drill using [`docs/RELEASE_CHECKLIST.md`](../docs/RELEASE_CHECKLIST.md): anonymized upgrade smoke, backup/restore drill, Windows/macOS/Linux smoke, support-bundle review.
- [x] Create customer version tracker template: [`OPS_CUSTOMER_TRACKER_TEMPLATE.csv`](OPS_CUSTOMER_TRACKER_TEMPLATE.csv). Still needs owner/process and secure PII handling.
- [ ] Decide minimum field security baseline: loopback default, firewall rules for LAN, trusted reverse proxy for HTTPS/remote access, password policy, backup/passphrase handling.

## 10. Useful references

- [`README.md`](../README.md) - product overview, setup, Docker, licensing, backup/restore, support policy.
- [`docs/ONBOARDING.md`](../docs/ONBOARDING.md) - detailed human onboarding, architecture, watchlist, owner answers.
- [`docs/application-deep-dive.md`](../docs/application-deep-dive.md) - entities, routes, package layout, behavior.
- [`docs/RELEASE_CHECKLIST.md`](../docs/RELEASE_CHECKLIST.md) - release gate and manual sign-offs.
- [`docs/INSTALL_UPDATE_ROLLBACK_CHECKLIST.md`](INSTALL_UPDATE_ROLLBACK_CHECKLIST.md) - field install/update/rollback checklist.
- [`docs/OPS_CUSTOMER_TRACKER_TEMPLATE.csv`](OPS_CUSTOMER_TRACKER_TEMPLATE.csv) - customer install/license/version/support tracker template.
- [`docs/troubleshooting.md`](../docs/troubleshooting.md) - support troubleshooting.
- [`TODO.md`](../TODO.md) - known manual/external follow-ups.