# Simulation 02 - SQL DDL skeleton

**Input:** `../../leonbookinsKarpathos.udml.yaml`
**Command:** `python3 generate.py`

## What was generated
- `schema.generated.sql` for tables declared in UDML (bookings, rooms, users).

## Result
- Generated successfully.

## Gaps exposed
- Only 3 tables modeled; missing tables from actual DB/app domain: `customer_types`, `booking_agencies`, `guest_count_options`, join/aux tables if any.
- Missing constraints/defaults/checks (enum checks, date checks, money >=0).
- Missing indexes beyond one example.
- Money stored as INTEGER cents is implied but not fully enforced/mapped.
- No migrations/seed data/admin bootstrap.
- No compatibility strategy for existing SQLite DB files.
