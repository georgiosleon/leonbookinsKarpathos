# Simulation 01 - OpenAPI/REST skeleton

**Input:** `../../leonbookinsKarpathos.udml.yaml`
**Command:** `python3 generate.py`

## What was generated
- `openapi.generated.json`: OpenAPI 3.0 skeleton (paths + component schemas + role extensions).

## Result
- Generated successfully.
- Covers REST operations and basic entity schemas.

## Gaps exposed
- No real request/response DTO schemas per operation (only names/refs partially).
- No error response schemas/examples.
- Date format differs (UI ISO vs API dd/MM/yyyy) not modeled as schema format mapping.
- Money represented loosely (number) vs actual integer-cents DB/JSON behavior needs explicit rule.
- Auth/CSRF/login endpoints not fully represented as OpenAPI flows.
- PDF endpoint response type not fully described.
