# End-to-end workflow (predictable, human+AI)

## A. Forward (spec -> running software)

1. **Input**: fill `templates/change-request-template.md`.
2. **Spec**: update BSpec/rule registry (IDs, scenarios, acceptance criteria).
3. **UX/API**: update UI contract + API contract.
4. **Behavior**: update state machine/decision table if logic is stateful or money/legal.
5. **Implement**: smallest code change mapped to IDs.
6. **Verify**:
   - `node frontend/scripts/check-spec-framework.js`
   - targeted tests (backend/frontend)
   - impacted scenario replay/simulation for rule changes
7. **Review gate**:
   - required for auth, money, data migration, legal/tax, security
8. **Release**: deploy with rollback notes.
9. **Learn**: capture outcome, update templates/checklists.

## B. Reverse (running software -> spec)

Use when code already exists (this project now) or when hotfixes happened.

1. Pick flow (UI action/API endpoint).
2. Trace code path (controller -> service -> repo/model).
3. Extract rule(s) as `RUL-*` with source links.
4. Extract screen/component contract as `UI-*`.
5. Extract endpoint contract as `API-*`.
6. Add scenario (`SCN-*`) and link existing test or add one.
7. Mark unknowns as `DEC-*` decisions.

## C. External law/tax/policy change workflow (governed)

1. Intake change (source document/link, jurisdiction, effective date).
2. Draft rule registry entry (new version, not overwrite history).
3. Impact analysis: affected bookings/reports/invoices/UI labels/APIs.
4. Simulation: replay historical data and compare before/after.
5. Human approval (domain/legal/accounting as needed).
6. Activate by effective date.
7. Monitor and record decision/outcome.

## D. Definition of Done

- Spec ID exists for changed behavior.
- API/UI contract updated if surface changed.
- Test or scenario exists.
- Spec check passes.
- Risky changes have human approval note/decision.
