# Missing Gap Analysis: `leonbookinsKarpathos.udml.yaml` -> existing Spring+React app

## Question
If you had `udml-standalone/leonbookinsKarpathos.udml.yaml` as input, could you generate the Spring Boot + React JS project we have now?

## Short answer
**Not fully / not 1:1 today.** You could generate a **large, runnable scaffold** (entities, DTOs, CRUD endpoints, SQL schema, forms/tables, route/menu shell, role guards, tests skeletons) and a strong implementation checklist. But to reproduce *this* project as-is, the UDML input is missing implementation-level detail (layout/styling, exact UI behavior, exact API error/response shapes, security wiring details, packaging, i18n copy, PDF/report formatting, timeline interaction nuances, etc.).

**Estimated coverage from current UDML (for this simple domain):**
- Domain/entities/rules/states: ~80%
- REST API surface (paths/methods/roles): ~75%
- SQL schema draft: ~70%
- UI structure (screens/components/field mapping): ~65%
- Full working app parity (pixel/behavior/build/deploy): ~35-45%

## What the current UDML gives (input present)
- System metadata + tech intent (Spring/React/SQLite)
- Entities/fields/types/required/enum/computed/refs
- Business rules (`RUL-*`) and scenarios (`SCN-*`)
- UI screens/components, field->component mapping, actions, role visibility
- REST resources/operations/methods/paths/roles
- SOAP variant mapping (spec-only)
- SQL table/column/key/fk draft
- UML class diagram + state machines
- Data-field actions (`on_change`)
- Subsystems + domain events (integration contract)
- Trace to current code areas (in language spec)

## Gaps (what is still needed to generate *this* project)

### 1. UI/UX fidelity (major gap)
Missing:
- Exact layout/wireframe (grid positions, spacing, responsive breakpoints, visual hierarchy)
- Component props/variants (sizes, labels placement, helper text, icons, colors, CSS classes)
- Exact interaction details: timeline drag/zoom behavior, selection/focus rules, move-to-date behavior, date-range presets
- Form behavior details: inline validation timing, dirty-state, autosave/confirm behavior, keyboard shortcuts
- Empty/loading/skeleton design (beyond names)
- Exact copy/text/i18n keys per message/button/label (EL/EN strings)
- Navigation details (tabs active state, URL param behavior, deep-link rules)
- Accessibility details (focus order, ARIA specifics beyond basic roles)

Needed input:
- Screen wireframes/mockups or layout spec per screen
- UI state tables per component (loading/empty/error/disabled/success)
- i18n bundle (keys -> EL/EN)
- Interaction spec for Timeline and Form (events, gestures, edge cases)

### 2. API contract precision (major gap)
Missing:
- Exact request/response JSON schemas (field names, nullability, formats, examples)
- Error model (status codes, error body schema, validation error structure, conflict payload)
- Pagination/sorting/filtering conventions
- Id generation semantics (UUID/int), server-set fields, defaults
- Date/money encoding rules precisely (ISO vs `dd/MM/yyyy`, cents vs decimal)
- Auth/session/CSRF endpoint behavior details (login redirect, cookie names, CSRF header contract)
- OpenAPI document (machine-readable)

Needed input:
- OpenAPI 3.x spec (or JSON Schema for all DTOs + endpoint contracts)
- Error catalog (`400/401/403/404/409/500` with bodies)
- Auth flow spec (session cookie, CSRF, redirects)

### 3. Backend implementation detail (major gap)
Missing:
- Service-layer method signatures/transaction boundaries
- Exact validation messages and exception mapping
- Security config details (CSRF rules, session policy, CORS, headers, password encoding)
- Persistence mapping details (JPA annotations, converters for money/date, naming strategy)
- Query logic (filters used by report/export, ordering)
- File generation (PDF template/layout/fonts)
- Seed/bootstrap data/migrations
- Logging/audit/observability

Needed input:
- Module/package architecture spec
- Security policy spec
- Migration/seed spec (Flyway/Liquibase or SQL init scripts)
- Report/PDF template spec

### 4. Frontend implementation detail (major gap)
Missing:
- State management pattern (local state/hooks/store), data fetching/caching strategy
- API client contract (error handling, redirects, CSRF token handling)
- Component composition tree and reusable props contracts
- Routing strategy (query-param based in this app) details
- Date parsing/formatting utilities behavior
- Timeline library config (vis-timeline options, item rendering, tooltip format)
- Build tooling config (Vite, TS/JS choice, lint/test setup)

Needed input:
- Frontend architecture spec
- Component prop contracts / Storybook-like spec
- Client-side validation + formatting rules

### 5. Data/storage detail (medium gap)
Missing:
- Full DDL for all tables/constraints/indexes/defaults (only partial in UDML)
- Migrations/history and compatibility rules
- Money representation confirmation (cents int vs decimal) and conversion rules
- Legacy data quirks/cleanup rules
- Backup/restore/DB file location policy

Needed input:
- Complete SQL DDL + migrations
- Data dictionary and migration policy

### 6. Build, packaging, runtime, ops (major gap)
Missing:
- Maven/Gradle config, plugin config, Java version/toolchain
- Frontend build integration/static asset packaging
- `application.properties` / env config / profiles
- Run scripts, port config, portable Java packaging
- Docker/CI/CD (if needed)
- Test strategy and fixtures

Needed input:
- Build spec (pom, scripts, env vars, profiles)
- Deployment/run spec

### 7. Test parity (medium gap)
Missing:
- Exact existing test cases/assertions/fixtures
- UI tests (component/e2e) selectors/flows
- API contract tests and security tests
- Golden data for reports/PDF

Needed input:
- Test plan mapped to `RUL/SCN`
- Fixtures/snapshots

### 8. Domain gaps / ambiguities in current UDML
- Some fields exist in code/UI but not fully modeled in UDML (e.g. all booking detail fields are listed, but not all UI layout constraints/validation messages)
- Housekeeping bulk action is described but not fully modeled as command endpoint (currently UI loops single-room endpoint)
- `balance`/money types show logical money, but DB uses integer cents in practice (needs explicit type mapping rule)
- Some lookup sources are UI/runtime specific (`countries.json`) not modeled as domain resource
- No explicit audit/history model
- No explicit i18n model
- No explicit PDF/report layout model
- SOAP is marked spec-only; generating it would require WSDL + adapter layer

## What *can* be generated now (from current UDML alone)

### Can generate automatically (high confidence)
- SQL DDL draft (tables/columns/PK/FK/index skeleton)
- OpenAPI skeleton (REST paths/methods/roles/request-response names)
- JSON Schema drafts for entities/enums
- JSON Forms-style form schema skeletons (basic fields/widgets)
- Spring Boot scaffold: entities, repositories, controller stubs, DTOs, enum classes, validation annotations
- React scaffold: routes/pages, basic forms/tables, API client stubs, role-based menu guards
- State machine/test case stubs from `RUL/SCN/WF`
- Traceability matrix (rule -> screen -> API -> DB)

### Can generate partially (needs templates/assumptions)
- Service logic for simple calculations/state checks (balance, nights, overlap guard)
- CRUD controllers/services for options/users/rooms
- Timeline component wiring (library-specific config assumed)
- Security config skeleton (role rules)

### Cannot generate reliably yet
- Pixel/UX-equivalent UI
- Exact existing behavior/messages/i18n
- PDF export layout parity
- Production-ready auth/session/CSRF edge-case parity
- Existing data migration/backward-compatibility behavior

## Minimum missing inputs to reach ~90% generation fidelity
1. **OpenAPI + JSON Schemas** (full request/response/error/auth)
2. **UI layout spec/wireframes + i18n keys/messages**
3. **Complete SQL DDL/migrations + money/date encoding rules**
4. **Security/config spec** (auth, csrf, roles, env)
5. **Component interaction specs** for Timeline + Booking form (state tables)
6. **Report/PDF template spec**
7. **Build/deploy spec** (Maven/Vite/scripts/profiles)

## Recommended next step
Create a `leonbookinsKarpathos.v0.2.udml.yaml` (or companion files) that adds:
- `schemas/` (JSON Schema per entity/request/response)
- `ui_layout/` (wireframe refs + component props/states)
- `api_errors/` + OpenAPI export
- `db/migrations/` SQL
- `i18n/` message keys
- `tests/` executable scenario fixtures
