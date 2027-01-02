# DEMO_DATA.md — Demo / Seed Data

**Document type:** Demo / QA data guide  
**Tone:** practical, reproducible  
**Use this for:** loading demo data and verifying key screens/reports.

This document explains the demo data available for AssetFlow.

---

## 1. Built-in demo seed (automatic)

The app includes a built-in demo seeder: `DemoDataInitializer`.

### When it runs
- Runs on startup (`@PostConstruct`)
- Only when **both** assets and bookings are empty
- Controlled by property:

```properties
app.seed-demo-data=true
```

Default is `true` (`matchIfMissing=true`).

### What it does
If DB is empty, it inserts:
- sample assets (rooms/boat/bike)
- sample bookings with statuses (PAID/ACTIVE/CLOSED/CANCELLED)
- financial lines (payments/costs/pass-throughs/expenses)
- a fee rule (climate fee)

It uses **dates relative to today** so Dashboard/Reports show meaningful data immediately.

---

## 2. Built-in demo data contents

### Assets

| ID | Type | Name | Notes |
|---|---|---|---|
| `room-apt1` | rooms | APT 1 | Sea view apartment, CLEAN, AMA set |
| `room-apt2` | rooms | APT 2 | Garden apartment, DIRTY, AMA set |
| `boat-blue` | boats | Blue Boat | Small day boat |
| `bike-city` | bikes | City Bike 1 | City bike |

### Bookings (relative to today)

| ID | Asset | Guest | Status | Timing (relative) | Purpose |
|---|---|---|---|---|---|
| `b-room-paid` | APT 1 | Maria Papadopoulou | PAID | -2 days → +1 day | stayover/departs tomorrow, fully paid |
| `b-room-active` | APT 1 | John Smith | ACTIVE | -1 day → +2 days | stayover, balance due |
| `b-room-closed` | APT 2 | Owner Block | CLOSED | today → +2 days | blocking/closed |
| `b-room-cancelled` | APT 2 | Cancelled Guest | CANCELLED | +5 → +7 days | cancelled (should not block/count as bookable) |
| `b-boat-active` | Blue Boat | Nikos Boat | ACTIVE | today → +2 days | arrives today, deposit paid |
| `b-bike-paid` | City Bike 1 | Anna Bike | PAID | -3 days → today | departs today |

### Financial lines (examples)

| Line | Type | Booking/Asset | Amount | Meaning |
|---|---|---:|---:|---|
| `p1` | PAYMENT | `b-room-paid` | 450.00 | full payment |
| `c1` | COST | `b-room-paid` | 45.00 | commission |
| `pt1` | PASSTHROUGH | `b-room-paid` | 24.00 | climate fee (neutral) |
| `p2` | PAYMENT | `b-room-active` | 300.00 | deposit (balance remains) |
| `pt2` | PASSTHROUGH | `b-room-active` | 32.00 | climate fee |
| `p3` | PAYMENT | `b-boat-active` | 100.00 | deposit |
| `c3` | COST | `b-boat-active` | 15.00 | fuel/check |
| `e1` | EXPENSE | APT 1 | 35.00 | electricity/utility |
| `e2` | EXPENSE | APT 1 (linked to booking) | 12.00 | supplies (linked expense) |

> Amounts above are shown in euros for readability; DB stores money as integer cents.

### Fee rule
- `rule-climate-apt` — Climate fee, rooms, APARTMENT_ROOM, 8.00/night, season 04-01 to 10-31 (PER_NIGHT)

---

## 3. Default users (seeded separately)

User accounts are seeded by `DatabaseInitializer` (not by demo data seeder).

| Role | Default username | Default dev password | Override env vars |
|---|---|---|---|
| ADMIN | `admin` | `1qaz2wsx3edc` | `APP_ADMIN_USERNAME` / `APP_ADMIN_PASSWORD` |
| OPERATOR | `user` | `1qaz2wsx3edc` | `APP_OPERATOR_USERNAME` / `APP_OPERATOR_PASSWORD` |
| GUEST | `guest` | `1qaz2wsx3edc` | `APP_GUEST_USERNAME` / `APP_GUEST_PASSWORD` |

Notes:
- Existing users are not overwritten.
- In prod, default passwords are rejected (set strong env passwords).

---

## 4. How to reseed demo data (dev)

Because auto-seed runs only when DB is empty, the simplest reseed is:

```bash
# stop app first
rm -f bookings.db
java -jar target/leonbookinsKarpathos-2.0.2.jar
```

This recreates schema and (with `app.seed-demo-data=true`) inserts demo data.

---

## 5. Disable demo data

Run with:

```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar --app.seed-demo-data=false
```

Or in properties/env:

```properties
app.seed-demo-data=false
```

---

## 6. Manual seed (ad-hoc, for testing)

If you need a custom dataset (specific dates, specific scenarios), you can insert records directly into SQLite while the app is stopped.

Example (Python, run in project dir):

```bash
python3 - <<'PY'
import sqlite3, uuid
con = sqlite3.connect('bookings.db')
cur = con.cursor()
# insert custom assets/bookings/financial_lines here
con.commit()
con.close()
print('ok')
PY
```

### Important manual-seed rules
- Stop the app before writing to `bookings.db` (avoid locks/conflicts).
- Use valid enum/string values:
  - `booking.status`: `active`, `paid`, `cancelled`, `closed` (lowercase in DB constraint)
  - `financial_lines.kind`: `PAYMENT`, `COST`, `PASSTHROUGH`, `EXPENSE`
- Money is stored in **cents** (integer): `€12.50` = `1250`.
- `request_DateTime` should use SQLite-friendly format like `2026-12-31 00:00:00`.
- Dates in booking fields are stored as ISO dates (`YYYY-MM-DD`) in DB model.
- Back up DB before manual edits if data matters.

---

## 7. Quick verification after seeding

After login, verify:
- Dashboard shows arrivals/departures/stayovers
- Bookings page shows room/boat/bike bookings
- Reports → Cash forecast shows expected inflow/overdue
- Reports → Profit shows rows and totals

---

## 8. Notes

- Built-in demo seed is for local/dev/demo use.
- It is intentionally small and KISS.
- For deterministic automated tests, prefer test fixtures over demo seeder data.
