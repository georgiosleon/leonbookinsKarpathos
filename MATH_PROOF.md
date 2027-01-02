# MATH_PROOF.md — AssetFlow Money Math (Proof & Examples)

**Document type:** Audit / correctness reference  
**Tone:** exact, step-by-step  
**Use this for:** verifying money calculations, report logic, and edge cases.

This document explains the money math used by AssetFlow, why it is consistent, and gives worked examples for the main features.

---

## 1. Money model (source of truth)

All booking money is based on one ledger table: `financial_lines`.

| Line kind | Meaning | Direction | Affects |
|---|---|---:|---|
| `PAYMENT` | Money received from guest/customer | ↑ Inflow | `received`, `balance` |
| `COST` | Booking-related cost (commission, cleaning, etc.) | ↓ Outflow | booking cost totals / net |
| `PASSTHROUGH` | Collected but not owner income (e.g. climate fee) | • Neutral | pass-through totals / net |
| `EXPENSE` | Owner/operational expense | ↓ Outflow | expense totals / net |

**Stored vs computed**
- Stored on booking: `grossTotal`, dates, status, etc.
- Computed from lines: `receivedTotal`, `costsTotal`, `passThroughTotal`, `balance`.

---

## 2. Core formulas (from code)

For a booking:

```text
receivedTotal    = Σ(amount of PAYMENT lines for booking)
costsTotal       = Σ(amount of COST lines for booking)
passThroughTotal = Σ(amount of PASSTHROUGH lines for booking)

balance          = grossTotal - receivedTotal
netAfterBookingCosts = grossTotal - passThroughTotal - costsTotal
```

For profit reporting (period):

```text
ownerExpenses    = Σ(amount of EXPENSE lines in period, scoped by asset/type filter)

netBeforeOwnerTax = grossTotal - passThroughTotal - costsTotal - ownerExpenses
```

Where:
- booking totals are taken from bookings in the selected period (arrival/start-date based in profit report)
- expenses are taken by expense date in period
- pass-throughs are shown separately because they are **not owner income**

---

## 3. Invariants (what must always be true)

1. **Balance identity**
   ```text
   grossTotal = receivedTotal + balance
   ```
2. **No pass-through as income**
   Pass-throughs reduce/report separately; they are not added to owner net.
3. **No double-count by kind**
   PAYMENT/COST/PASSTHROUGH/EXPENSE are different kinds; totals sum only their own kind.
4. **Deterministic computation**
   Same inputs (gross + lines) => same totals.
5. **Cash forecast uses unpaid balance only**
   ```text
   expectedIn = balance (when balance > 0 and booking is Active/Paid)
   ```

---

## 4. Proof (simple algebraic)

Given:
- `G = grossTotal`
- `P = receivedTotal = Σ payments`
- `B = balance`

Code computes:
```text
B = G - P
```

Therefore:
```text
G = P + B
```

This proves every euro of gross is either already received (`P`) or still expected (`B`).

For owner result:
```text
N = G - PT - C - E
```
where `PT` pass-through, `C` booking costs, `E` owner expenses.

This separates:
- money collected for others (`PT`, neutral)
- money spent to run booking/business (`C`, `E`, outflow)
- remaining owner result (`N`)

---

## 5. Worked examples (all main features)

## Example 1 — Simple booking, no payments
- Gross = €500
- Payments = none

```text
received = 0
balance  = 500 - 0 = 500
```

Result: €500 still expected (↑).

---

## Example 2 — Partial payment
- Gross = €500
- Payments = €200

```text
received = 200
balance  = 500 - 200 = 300
```

Result: €200 received, €300 still expected.

---

## Example 3 — Multiple payments
- Gross = €500
- Payments = €200 + €100 + €200 = €500

```text
received = 500
balance  = 500 - 500 = 0
```

Result: fully paid.

---

## Example 4 — Overdue logic (cash forecast)
Today = 2027-01-02
- Booking A: Active, gross €300, received €100, due date 2027-01-01

```text
balance = 300 - 100 = 200
expectedDate = 2027-01-01 (due date)
overdue because expectedDate < today and balance > 0
```

Result: €200 overdue expected inflow.

---

## Example 5 — Due date fallback to arrival date
- Booking B: Active, gross €150, received €0, due date missing, arrival 2027-01-20

```text
balance = 150
expectedDate = 2027-01-20 (arrival, estimated)
```

Result: forecast includes €150 on 2027-01-20 (marked estimated).

---

## Example 6 — Cash forecast horizon windows
Today = 2027-01-02 (window starts today)

| Booking | Balance | Expected date | 1W (to 01-09) | 2W (to 01-16) | 1M (to 02-02) |
|---|---:|---|---:|---:|---:|
| A | €200 | 2027-01-05 | ✅ | ✅ | ✅ |
| B | €300 | 2027-01-10 | ❌ | ✅ | ✅ |
| C | €150 | 2027-01-20 | ❌ | ❌ | ✅ |

Totals:
- 1W = €200
- 2W = €500
- 1M = €650

---

## Example 7 — Booking costs (commission/cleaning)
- Gross = €500
- Received = €500
- COST lines = €25 commission + €15 cleaning = €40

```text
balance = 500 - 500 = 0
netAfterBookingCosts = 500 - 0 - 40 = 460
```

Result: fully paid, but booking costs reduce net.

---

## Example 8 — Pass-through is neutral (not owner income)
- Gross = €510 (includes €10 climate fee collected)
- Received = €510
- PASSTHROUGH = €10 climate fee
- COST = €0

```text
balance = 0
netAfterBookingCosts = 510 - 10 - 0 = 500
```

Result: €10 was collected but is not owner income.

---

## Example 9 — Profit report (full)
- Gross = €1,000
- Payments = €800 (balance €200)
- Costs = €70
- Pass-throughs = €30
- Owner expenses = €50

```text
received = 800
balance = 1000 - 800 = 200
netBeforeOwnerTax = 1000 - 30 - 70 - 50 = 850
```

Result:
- expected in still = €200
- owner net before tax = €850

---

## Example 10 — Multiple assets (per-asset rows)
Period totals from two assets:

| Asset | Gross | Costs | Pass-through | Expenses | Net |
|---|---:|---:|---:|---:|---:|
| APT 1 | 500 | 40 | 10 | 35 | 415 |
| Blue Boat | 200 | 15 | 0 | 20 | 165 |
| **Total** | **700** | **55** | **10** | **55** | **580** |

Check total:
```text
700 - 10 - 55 - 55 = 580
```

---

## Example 11 — Cancelled booking excluded from cash forecast/profit logic
- Booking X: CANCELLED, gross €400, received €0

Cash forecast rule requires Active/Paid and balance > 0.
```text
eligible = false (cancelled)
```

Result: excluded from expected inflow/profit bookable totals.

---

## Example 12 — Closed booking
- CLOSED blocks availability (operations)
- but is not counted as “bookable revenue” in bookable logic

Result: operationally blocked, but not treated as active paid revenue.

---

## Example 13 — Expense linked to booking (no double count by kind)
- Booking has COST line €20 (cleaning)
- Separate EXPENSE line €20 linked to same booking (maintenance expense entry)

They are different kinds:
```text
costsTotal = 20   (COST)
ownerExpenses includes 20 (EXPENSE)
```

Both are real outflows (if both exist) and are counted in their own categories.  
The system’s duplicate check can flag suspicious linked expense vs booking cost category equivalents, but it does **not** silently delete/subtract automatically.

---

## Example 14 — Status/payment badge logic
Given `balance` and `received`:
```text
if balance <= 0      -> paid
else if received > 0 -> partial
else                 -> unpaid
```

Examples:
- gross 100, received 100 => paid
- gross 100, received 40  => partial (balance 60)
- gross 100, received 0   => unpaid

---

## Example 15 — Refund/negative? (guardrail)
Current model assumes normal non-negative money lines.  
If negative values were entered manually in DB, formulas would still compute algebraically, but operational meaning becomes ambiguous.  
**Rule:** keep amounts >= 0; represent refunds/corrections explicitly as a business process (future enhancement).

---

## Example 16 — All features combined (realistic scenario)

### Setup
- Room booking (Active), gross €500, due tomorrow
- Payments: €200
- Cost: €25 cleaning
- Pass-through: €10 climate fee
- Owner expense (same asset): €15 supplies

### Calculations
```text
received = 200
balance = 500 - 200 = 300              (expected inflow ↑)
netBeforeOwnerTax = 500 - 10 - 25 - 15 = 450
```

### What user sees
- Cash forecast: +€300 expected (tomorrow / due date)
- Profit: gross 500, pass-through 10 (neutral), costs 25, expenses 15, net 450
- Dashboard: may show overdue/attention if unpaid/overdue rules match

---

## 6. Feature-to-math mapping

| Feature | Math used |
|---|---|
| Booking balance | `gross - ΣPAYMENT` |
| Payment status | balance/received thresholds |
| Profit report | gross - pass-throughs - costs - owner expenses |
| Cash forecast | unpaid balances of Active/Paid bookings, due date fallback to arrival |
| Overdue | expectedDate < today and balance > 0 |
| Dashboard expected-in card | cash forecast (1 month window) + overdue |
| Pass-through reporting | ΣPASSTHROUGH (neutral) |
| Expense reporting | ΣEXPENSE by date/asset/type |
| PDF exports | same computed totals as UI/API |

---

## 7. Manual verification checklist (quick audit)

For any booking:
1. Add up all PAYMENT lines = received
2. gross - received = balance
3. Add up COST lines = booking costs
4. Add up PASSTHROUGH lines = pass-through
5. Profit net = gross - pass-through - costs - owner expenses

If all 5 match, the report is mathematically consistent.

---

## 8. Notes / limits

- Money stored as integer cents in DB (avoids floating-point drift).
- Dates matter: profit uses booking arrival/start in period; expenses use expense date; cash forecast uses due date/arrival.
- No automatic migration framework yet (Flyway recommended later).
- The system is deterministic; forecast accuracy depends on correct due dates and recorded payments.
