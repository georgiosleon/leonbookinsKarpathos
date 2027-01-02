# AssetFlow (Karpathos Bookings) — Business & Use Case Guide

**Document type:** Sales / owner / stakeholder guide  
**Tone:** clear, practical, decision-focused  
**Use this for:** understanding value, workflows, scenarios, and business outcomes.

> **Executive summary (sales-ready):** AssetFlow is a simple, reliable operations-and-money system for small hospitality/rental businesses managing **rooms, boats, and bikes** in one place. It tracks bookings, payments, costs, pass-through fees, and expenses, then turns them into clear reports a business owner can trust: *what came in, what went out, what is still owed, and what money is expected next.*

---

## 1. What this product is

**AssetFlow** helps a small business run daily bookings and understand money without spreadsheets.

| What you manage | Examples |
|---|---|
| Assets | Rooms / apartments, boats, bikes |
| Bookings | Guest/customer reservations with dates, price, status |
| Money lines | Payments (in), costs (out), pass-through fees (neutral), expenses (out) |
| Reports | Booking summary, profit, cash forecast, statutory room reports (Greek) |

**KISS principle:** one system, one booking flow, one money ledger, clear reports.

---

## 2. Goals & objectives

| Goal | Objective | How the system supports it |
|---|---|---|
| Never lose track of bookings | See who arrives, stays, departs | Dashboard + calendar + booking list |
| Know who owes money | Track gross, received, balance | Booking financials + “Needs attention” |
| Know expected cash coming in | Forecast unpaid balances by due date | Cash forecast (1W/2W/3W/1M/2M/3M/6M/All/Custom) |
| Know real profit | Separate income, costs, pass-throughs, expenses | Profit report with clear math |
| Stay compliant (rooms, Greece) | Produce statutory/operational room reports | STR / climate-fee / housekeeping views |
| Keep it simple | Same workflow for rooms/boats/bikes | Generic assets + shared booking/report logic |

---

## 3. Stakeholders

| Stakeholder | Needs | Main screens |
|---|---|---|
| Owner | Profit, cash coming in, overdue money, business health | Dashboard, Reports, Cash forecast |
| Manager / Operator | Daily operations, bookings, check-in/out, payments | Dashboard, Bookings, Calendar |
| Accountant | Accurate totals, categories, exportable reports | Reports, Expenses, PDF exports |
| Cleaner / Housekeeping (room flow) | Which room is dirty/clean | Dashboard housekeeping / room status |
| Customer / Guest (indirect) | Correct booking and payment handling | Booking record (managed by staff) |

---

## 4. Main user scenarios (teach adults & kids)

### Scenario A — “A guest books and pays later” (Owner/Manager)
1. Create/select an asset (Room/Boat/Bike).
2. Create booking (guest, dates, gross total, due date).
3. Record payments when money arrives.
4. System calculates balance automatically.
5. Cash forecast shows when money is expected.

**Result:** no manual math, no forgotten balance.

### Scenario B — “Today’s operations” (Manager)
1. Open Dashboard.
2. See arrivals, departures, stayovers, needs attention.
3. Mark room housekeeping status.
4. Open booking and record payment or update details.

**Result:** one quick look for today.

### Scenario C — “What money is coming in?” (Owner)
1. Open Reports → Cash forecast.
2. Choose horizon (1W/2W/3W/1M/2M/3M/6M/All/Custom).
3. Review expected inflow, overdue, and due-date list.
4. Export PDF if needed.

**Result:** confident cash planning.

### Scenario D — “Did we make money?” (Owner/Accountant)
1. Open Reports → Profit.
2. Select period and asset type.
3. Review gross, booking costs, pass-throughs, expenses, net before owner tax.
4. Export PDF.

**Result:** clear profit view with no pass-through confusion.

### Scenario E — “Bike/boat rental” (same simple flow)
1. Add a Boat or Bike asset.
2. Create booking (same fields).
3. Add payment/cost/expense lines as needed.
4. See it in type-filtered reports.

**Result:** one system for all rental asset types.

---

## 5. Value proposition (why this is useful)

| Business pain | Without system | With AssetFlow |
|---|---|---|
| Scattered booking info | WhatsApp/paper/spreadsheets | One booking record |
| Missed payments | Manual checking | Balance + overdue + needs attention |
| Cash uncertainty | Guessing | Cash forecast by horizon |
| Profit confusion | Pass-throughs mixed with income | Separate neutral pass-throughs |
| Multi-asset chaos | Different tools for rooms/boats/bikes | One generic platform |
| Reporting stress | Manual totals | One-click report views/PDFs |

**Sales message:** *Simple enough for daily use, structured enough for trustworthy money decisions.*

---

## 6. Reports (business view)

| Report | Question it answers | Money meaning |
|---|---|---|
| Bookings report | What bookings happened in a period? | Gross/received/balance summary |
| Cash forecast | What money is expected to come in? | Unpaid balances by expected date |
| Profit report | What did we really earn? | Gross − pass-throughs − costs − expenses |
| Statutory (rooms) | What room compliance totals are due/reported? | Room-specific statutory values |

### Money legend (used in UI)

| Symbol | Meaning | Color | Examples |
|---|---|---|---|
| `↑` | Inflow (money in / expected in) | Green | Received payment, balance due |
| `↓` | Outflow (money out) | Red | Commission/cost, expense |
| `•` | Neutral / pass-through (not owner income) | Gray | Climate fee collected then remitted |

---

## 7. Main business process (ASCII)

```text
+------------------+      +-------------------+      +----------------------+
|  Add Asset       | ---> |  Create Booking   | ---> |  Record Money Lines  |
| (room/boat/bike) |      | (gross, due date) |      | payment/cost/pass-th |
+------------------+      +-------------------+      +----------+-----------+
                                                                 |
                                                                 v
+------------------+      +-------------------+      +----------------------+
|  Decide / Act    | <--- |  Reports & Alerts | <--- |  System Calculates   |
| collect/plan/fix |      | dashboard/forecast|      | balance/net/cashflow |
+------------------+      +-------------------+      +----------------------+
```

---

## 8. Worked example (Appendix A)

### Example 1 — Room booking (partial payment)

- Gross total: **€500.00**
- Payment received: **€200.00**
- Cost (commission): **€25.00**
- Pass-through (climate fee): **€10.00** (neutral)

**Math:**
- Received = €200.00
- Balance (expected in) = €500.00 − €200.00 = **€300.00** ↑
- Net before owner tax = €500.00 − €10.00 − €25.00 − €0.00 = **€465.00**

**Meaning:** business still expects €300 from guest; real owner result after pass-through/cost is €465.

### Example 2 — Boat booking (paid) + expense

- Gross: €450.00, Received: €450.00, Fuel cost: €30.00, Maintenance expense: €20.00
- Balance = €450 − €450 = **€0**
- Net = €450 − €0 − €30 − €20 = **€400.00**

### Example 3 — Cash forecast

Today = 2027-01-02. Active booking balance €300 due 2027-01-10, another €150 with no due date arriving 2027-01-20.

- 1W window (to 2027-01-09): €0
- 2W window (to 2027-01-16): €300
- 1M window (to 2027-02-02): €450

This shows *when* money is expected, not just total owed.

---

## 9. Limits (honest / practical)

- SQLite single-file DB: great for simple/single-node use; for heavy multi-user scale use PostgreSQL.
- Schema evolution currently Hibernate `ddl-auto=update` (no Flyway yet).
- No external mail/SMS/payment gateway integrations yet.
- Cash forecast depends on due date quality; missing due date falls back to arrival date (labeled estimated).

---

## 10. Next business improvements (optional)

- Reminder list for overdue balances.
- “Expected in next 30 days” on printed owner summary.
- Payment links/integration (future).
- Multi-property/tenant SaaS packaging.
