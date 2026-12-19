# UDML v0.2 Deterministic Generation Spec (FE/BE separated)

Purpose: define what is required for **100% deterministic generation** of the app when **frontend and backend are separated**.

**Deterministic means:** same spec inputs + same generator version + same standard component/theme versions => same generated output (behavior, structure, contracts, tests).

## Assumptions (already standardized / provided)

These are assumed fixed and versioned:
- **API mapping standard is OK**: REST operations map to typed client calls (OpenAPI-driven).
- **Component library is standard**: `UDML-STD-WIN-1` (Windows/common business components).
- **Theme is standard**: `UDML-STD-THEME-1` (design tokens, versioned).
- **FE/BE separated**: BE exposes API contract; FE consumes contract via generated typed client.

## Can we reach 100%?

| Area | 100% possible? | Condition |
|---|---:|---|
| Backend | Yes | Full deterministic BE spec is provided (API/schema/rules/DB/security/errors/build). |
| Frontend | Yes | Full deterministic FE spec is provided. API mapping + standard components/theme are necessary but **not sufficient**. |
| Whole app (FE+BE) | Yes | Both specs versioned together + golden tests pass. |

## What is missing for 100% FE (when API mappings/components/theme are already standard)

| Missing spec | Why needed (API mapping alone is not enough) | Deterministic artifact |
|---|---|---|
| 1. Screen layout spec | Knows components, not placement/responsiveness | `fe/screens/*.screen.yaml` |
| 2. Component instance contracts | Generic component != concrete behavior | `fe/component-catalog.yaml` + per-screen props |
| 3. UI state model | API has responses; UI has states/transitions | `fe/state/*.state.yaml` |
| 4. Interaction/event spec | Must define when/how API is called and UI reacts | `fe/interactions/*.interactions.yaml` |
| 5. View-model mapping | DTO shape != UI display model | `fe/view-models/*.vm.yaml` |
| 6. Client validation spec | Must define rule timing + message keys + server-error mapping | `fe/validation/*.validation.yaml` |
| 7. Routing/navigation spec | URLs/deeplinks/guards/redirects not in API | `fe/routes.yaml` (add when needed) |
| 8. i18n/copy catalog | No free-text ambiguity | `fe/i18n/*.json` keys (and message catalog) |
| 9. Error/edge-case UX mapping | 401/403/409/timeout/network need explicit UI behavior | in state/interaction specs |
| 10. Complex component contracts | Timeline/CrudTable have many implicit behaviors | `fe/complex-components/*.contract.yaml` |
| 11. Accessibility/keyboard spec | Focus/tab/ARIA behavior must be explicit | in screen/component/state specs |
| 12. Golden acceptance fixtures | Proves generated FE matches spec | `tests/*.scenario.yaml` (add) |

## BE 100% deterministic spec (summary)

BE is deterministic when these are explicit:
- OpenAPI 3.x contract (all endpoints, params, bodies, responses, errors, auth)
- JSON Schema for all DTOs/entities/validation
- SQL migrations + seeds + constraints/indexes + data encoding rules (money/date/null)
- Business rules/decision tables/state machines
- Security policy (session/JWT/CSRF/CORS/password hashing/role matrix)
- Error catalog (domain error -> HTTP status/body)
- Config/build/runtime (env vars, profiles, ports, packaging)
- Deterministic tests/fixtures mapped to rule IDs

See `be/BE-DETERMINISTIC-SPEC.yaml`.

## FE 100% deterministic spec (summary)

FE is deterministic when these are explicit:
- Standard component catalog + theme tokens (versioned)
- Screen layout tree (regions/components/props/bindings)
- Route/deeplink/guard spec
- UI state machines per screen
- Interaction/event-action-effect specs
- DTO <-> ViewModel mapping/formatting rules
- Client validation + message keys + server error field mapping
- i18n key catalog
- Complex component contracts (Timeline, CrudTable)
- Accessibility/focus rules
- Golden UI/API-mock/E2E test fixtures

See `fe/FE-DETERMINISTIC-SPEC.yaml` and the example files.

## This folder contents

- `be/BE-DETERMINISTIC-SPEC.yaml` - BE deterministic checklist/spec
- `fe/FE-DETERMINISTIC-SPEC.yaml` - FE deterministic checklist/spec (missing pieces)
- `fe/component-catalog.yaml` - standard component catalog (UDML-STD-WIN-1)
- `fe/design-tokens.yaml` - standard theme tokens (UDML-STD-THEME-1)
- `fe/screens/bookings.screen.yaml` - example full screen layout/binding spec
- `fe/state/bookings.state.yaml` - example UI state model
- `fe/interactions/bookings.interactions.yaml` - example interaction spec
- `fe/view-models/booking.vm.yaml` - example DTO<->VM mapping
- `fe/validation/booking.validation.yaml` - example validation spec
- `fe/complex-components/timeline.contract.yaml` - Timeline deterministic contract
- `fe/complex-components/crud-table.contract.yaml` - CrudTable deterministic contract
- `traceability/mapping-matrix.yaml` - rule/screen/component/api/state/test traceability
- `generators/pipeline.yaml` - deterministic generation pipeline

## Practical rule
- **API mapping = data plumbing**.
- **FE determinism = data plumbing + layout + state + interactions + view-model + validation + i18n + a11y + complex component contracts + golden tests**.
