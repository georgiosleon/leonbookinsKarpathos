# Executable UML / Behavior Models (lightweight)

These are **executable-spec models** (state + rules + scenarios) used to generate/validate tests. They describe current behavior and are the place to model future rule changes.

## 1) Booking state machine (WF-BOOKING-LIFECYCLE)

```mermaid
stateDiagram-v2
    [*] --> active: create
    active --> paid: update status (ADMIN/OPERATOR)
    active --> cancelled: update status (ADMIN/OPERATOR)
    paid --> active: update status (ADMIN/OPERATOR)
    paid --> cancelled: update status (ADMIN/OPERATOR)
    cancelled --> active: update status (ADMIN/OPERATOR)
    cancelled --> paid: update status (ADMIN/OPERATOR)
```

**Guard notes**
- Overlap validation applies when status is bookable (`active` or `paid`) and overlap prevention enabled.
- `cancelled` does not block availability.

## 2) Booking save decision table (RUL-BOOKING-001..005)

| Condition | Action |
|---|---|
| Missing required field / invalid date / invalid email | Reject (400/validation) |
| Room missing or inactive for new selection | Reject (400) |
| Reference value inactive for new selection | Reject (400) |
| Overlap prevention enabled AND status bookable AND date overlap exists | Reject (409) |
| Valid | Normalize money, compute nights/tax/balance, save |

## 3) Housekeeping state machine (WF-ROOM-HOUSEKEEPING)

```mermaid
stateDiagram-v2
    [*] --> CLEAN
    CLEAN --> DIRTY: set (ADMIN/OPERATOR)
    CLEAN --> INSPECTED: set (ADMIN/OPERATOR)
    DIRTY --> CLEAN: set (ADMIN/OPERATOR)
    DIRTY --> INSPECTED: set (ADMIN/OPERATOR)
    INSPECTED --> CLEAN: set (ADMIN/OPERATOR)
    INSPECTED --> DIRTY: set (ADMIN/OPERATOR)
```

## 4) Money rule (RUL-BOOKING-004)

```text
nights = days(endDate - startDate)
rentalTax = normalize(room.rentalTaxPerNight) * nights
balance = normalize(charge) - normalize(received) - normalize(commission)
rentalSubTotal = normalize(charge) - normalize(rentalTax)
```

## 5) External rule-change model (future-safe)

For tax/law changes, model as data:

```yaml
rule_id: RUL-TAX-EXT-001
effective_from: 2026-07-01
jurisdiction: GR
formula: "..."
source: "official reference"
approval: required
```

Execution path: draft rule -> simulate impacted bookings/reports -> human approval -> activate by effective date.
