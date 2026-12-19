# B-LIVE Spec Framework (applied to Leon Bookings)


This folder applies the **B-LIVE** framework to this project **without changing runtime behavior**. It turns the current code/UI/API into a predictable, reviewable source-of-truth model that can be used to build similar projects in other domains (bookings/resources, clinics, events, government services).

## What this is

- **Human-readable + machine-checkable** specs for domain rules, UI, API, architecture, and workflow.
- A **forward path** (input/spec -> design -> code -> tests -> release).
- A **reverse path** (existing code/UI/API/tests -> extracted spec) so the process is predictable and repeatable.
- A **governed self-improvement loop** for external rule changes (tax/law/policy), with human approval.

## Current project mapping (as-is)

| B-LIVE layer | Artifact in this repo |
|---|---|
| L0 Intent / glossary | `bspec/booking-domain.bspec.yaml` |
| L1 Rules/scenarios | `bspec/booking-domain.bspec.yaml`, `rules/rule-registry.json` |
| L2 UI/UX contracts | `ui/ui-contracts.yaml` |
| L3 API contract | `api/api-contract.md` |
| L4 Executable behavior | `architecture/executable-uml.md` |
| L5 Architecture (C4) | `architecture/c4.md` |
| L6 Build/Run checks | `workflow/end-to-end-workflow.md`, `../frontend/scripts/check-spec-framework.js` |
| L7 Feedback/rule changes | `workflow/reverse-engineering.md`, `templates/change-request-template.md` |
| Machine index | `spec-manifest.json` |

## Forward process (predictable)

1. **Capture input** using `templates/change-request-template.md` (business goal, actors, rules, data, UI, constraints).
2. **Update spec first** (`bspec` + `rules`) with IDs, scenarios, and acceptance criteria.
3. **Update UI/API contracts** (screen/component states, endpoints, permissions, errors).
4. **Model behavior** (state machine/rule table) for stateful or money/legal logic.
5. **Implement** code changes mapped to spec IDs.
6. **Verify**: automated tests + spec checks + manual acceptance scenarios.
7. **Review gates**: domain/security/legal review when required.
8. **Release & observe**: record outcomes; feed back into specs/rules.

## Reverse process (code -> spec)

Use `workflow/reverse-engineering.md`. The rule: every behavior in code/UI/API must map to a spec ID, or be marked as `legacy/unmodeled` with an owner and follow-up.

## How to reuse for a new domain

1. Copy `templates/domain-template.bspec.yaml` and `templates/ui-contract-template.yaml`.
2. Replace domain nouns (Booking/Room -> Appointment/Doctor/Room, Permit/Application, Event/Venue, etc.).
3. Keep the same IDs pattern (`DOM-ENT-*`, `RUL-*`, `API-*`, `UI-*`, `WF-*`).
4. Keep volatile rules (tax/law/pricing/eligibility) in a rule registry with effective dates and approval.
5. Run the spec check: `node frontend/scripts/check-spec-framework.js`.

## Guardrails (important)

- This framework **does not auto-apply legal/tax changes**. External rule changes require source, effective date, impact simulation, and human approval.
- Code remains the runtime source; specs are the governed intent/contract layer. Drift is handled by the reverse-process checklist and spec checks.
- No existing booking functionality was changed by adding this framework.
