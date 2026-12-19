# UDML Standalone (saved workspace)

This folder contains the UDML work saved on disk (isolated from app runtime code).

## What this is
- **UDML** = Unified Domain/UI/API/Data Mapping Language (lightweight YAML/JSON-first spec).
- Goal: predictable **input -> output** mapping for simple business domains (bookings, resources/appointments, events, permits).
- Reuse existing standards where they fit: **JSON Schema**, **JSON Forms**, **OpenAPI (REST)**, **WSDL/SOAP (variant)**, **SQL (v0.1)**, **UML class/state diagrams**, event messaging.

## Files (documented)

| File | Purpose |
|---|---|
| `UDML-v0.1.md` | **Language definition/spec** (the UDML v0.1 language): concepts, data types, UI component catalog, REST+SOAP mapping, SQL-first mapping, UML/state/data-field actions, event messaging, example. |
| `leonbookinsKarpathos.udml.yaml` | **Project instance/example** for this repo, written in UDML: entities, rules, screens/components, REST ops, SOAP spec-only mapping, SQL tables, UML states, data actions, events, scenarios. |
| `gap-analysis/missing_gap_analysis.md` | Gap analysis: can `leonbookinsKarpathos.udml.yaml` generate the current Spring+React app? What is missing for full parity. |
| `simulations/` | 4 runnable simulations/generators proving what can be generated now and what gaps remain. |
| `v0.2-deterministic/` | Deterministic FE/BE spec package (what is required for 100% generation; FE layout/state/interactions/VM/validation/routes/complex components). |
| `research/udml-formal-spec-and-research-paper.md` | Research paper + formal mathematical specification of UDML language/methodology/framework. |
| `research/checks/math_check.py` | Machine consistency/math checks for UDML artifacts. |
| `research/checks/math-check-report.json` | Latest math-check report output. |
| `research/formal/formal-model.md` | Formal model + axioms + proof obligations (mechanized-check form). |
| `research/formal/mechanized_checks.py` | Executable mechanized proof-obligation checks (P01-P13). |
| `research/formal/mechanized-check-report.json` | Latest mechanized-check PASS/FAIL report. |
| `research/formal/verified-core/` | Proof-oriented starter for full theorem-prover path (restricted core spec, Lean/Coq theorem skeletons, bounded exhaustive reference model + proof report). |
| `SESSION-DOCUMENTATION.md` | Full session documentation (requests, decisions, files created/modified/removed, checks, limitations, next steps). |
| `SYNC-STATUS.json` | Machine-readable sync manifest (file list, key hashes, latest check results, timestamp). |

## Simulations (saved)

| Simulation | Command | Output | Result |
|---|---|---|---|
| `sim-01-openapi-rest/` | `python3 generate.py` | `openapi.generated.json` | OK (21 paths, 6 schemas). REST skeleton generated. |
| `sim-02-sql-ddl/` | `python3 generate.py` | `schema.generated.sql` | OK. SQL DDL skeleton generated (partial tables). |
| `sim-03-jsonforms-ui/` | `python3 generate.py` | `booking.schema.json`, `booking.uischema.json`, `screens.generated.json` | OK. JSON Schema / JSON-Forms-style + screen manifest skeleton. |
| `sim-04-spring-react-skeleton/` | `python3 generate.py` | `spring/model/*.java`, `spring/api/*Controller.stub.java`, `react/pages/*.jsx`, `manifest.txt` | OK. Structural scaffold only (not runnable full app). |

Each simulation folder has its own `README.md` with result and gaps exposed.

## Key conclusion (documented)
- **Input available:** `leonbookinsKarpathos.udml.yaml` (plus language spec).
- **Can generate now:** scaffolds/skeletons (OpenAPI, SQL DDL, JSON Forms/schema, Spring/React stubs, traceability/checklists).
- **Cannot generate 1:1 yet:** full current app parity (exact UI/UX/i18n, exact API error/auth/CSRF contracts, full DB migrations, security wiring, PDF layout, build/deploy config, timeline behavior details, tests/fixtures).
- **Estimated coverage:** domain ~80%, REST surface ~75%, SQL draft ~70%, UI structure ~65%, full app parity ~35-45%.

See: `gap-analysis/missing_gap_analysis.md`.

## Important notes
- A small YAML fix was applied to `leonbookinsKarpathos.udml.yaml`: `response: Booking[]` -> `response: "Booking[]"` (YAML flow-sequence parsing issue). This indicates UDML needs a schema/validator.
- The old draft folder `udml-spec/` and empty `udml-spec-standalone/` were removed at user request; this folder is the kept/latest one.
- B-LIVE framework docs also exist separately in `docs/spec-framework/` (not duplicated here).

## Suggested next inputs (to increase generation fidelity)
1. OpenAPI 3.x + JSON Schemas for all request/response/error/auth contracts.
2. UI layout/wireframes + component state/interaction specs + i18n keys/messages.
3. Complete SQL DDL/migrations/seed + money/date encoding rules.
4. Security/build/deploy spec (Spring Security/CSRF/session, Maven/Vite/env/run scripts).
5. Report/PDF template spec + test fixtures mapped to `RUL/SCN`.
6. UDML v0.2 schema + validator.
