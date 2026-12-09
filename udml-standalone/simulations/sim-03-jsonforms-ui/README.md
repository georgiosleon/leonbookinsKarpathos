# Simulation 03 - JSON Forms / UI skeleton

**Input:** `../../leonbookinsKarpathos.udml.yaml`
**Command:** `python3 generate.py`

## What was generated
- `booking.schema.json` (JSON Schema draft for Booking)
- `booking.uischema.json` (JSON Forms-style UI schema draft)
- `screens.generated.json` (screen/component manifest)

## Result
- Generated successfully for basic form/table/timeline structure.

## Gaps exposed
- No layout/wireframe positions, grouping, columns, responsive behavior.
- No i18n labels/messages (uses raw field names).
- No custom renderer specs for complex components (`Timeline`, housekeeping `StatusSelect`, `CrudTable` row actions).
- No conditional rules/visibility beyond basic readonly.
- No date-format mapping (ISO UI vs dd/MM/yyyy API) and money/currency formatting rules.
- No lookup datasource wiring details (async loading, caching, disabled options logic).
