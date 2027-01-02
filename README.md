# AssetFlow (Karpathos Bookings)

**Simple bookings. Clear money. Confident decisions.**

AssetFlow is a practical booking + money-management app for small rental businesses managing **rooms, boats, and bikes** in one place.

It tracks bookings, payments, costs, pass-through fees, and expenses — then shows **what came in, what went out, what is owed, and what cash is expected next**.

---

## At a glance

| For | What they get |
|---|---|
| Owner | Profit, overdue balances, expected cash forecast |
| Manager / Operator | Daily arrivals/departures/stayovers, booking updates |
| Accountant | Clear totals, categories, PDF exports |

```text
Bookings + Money Lines  -->  Trusted Totals  -->  Reports / Decisions
      (rooms/boats/bikes)      (one ledger)       (cash + profit)
```

---

## Highlights

- **One system for multiple asset types:** rooms, boats, bikes
- **Booking operations:** calendar/dashboard, arrivals/departures/stayovers, status tracking
- **Money ledger (single source of truth):** payments, costs, pass-throughs, expenses
- **Trustworthy math:** balance and net calculated from ledger lines
- **Reports:** bookings summary, profit, cash forecast, statutory room reports
- **Cash forecast:** expected incoming money by horizon (1W/2W/3W/1M/2M/3M/6M/All/Custom) + overdue
- **Money markers:** `↑ inflow`, `↓ outflow`, `• neutral/pass-through`
- **Simple deployment:** single Java/Spring Boot JAR + SQLite DB

---

## Quick start

### Build

```bash
mvn clean package
```

### Run

```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```

Open: <http://localhost:8080>

> For full setup/config/production notes, see **[INSTALL.md](INSTALL.md)**.

---

## Default demo users (local/dev)

Default users are auto-created if missing (see `INSTALL.md` for security details/env overrides):

| Role | Username | Default dev password |
|---|---|---|
| ADMIN | `admin` | `1qaz2wsx3edc` |
| OPERATOR | `user` | `1qaz2wsx3edc` |
| GUEST | `guest` | `1qaz2wsx3edc` |

**Production:** set strong `APP_*_PASSWORD` env vars (startup fails in prod if default passwords are used).

---

## Demo data

When the DB is empty, built-in demo data can be seeded automatically (`app.seed-demo-data=true` by default).

See **[DEMO_DATA.md](DEMO_DATA.md)** for what gets created and how to reseed.

---

## Documentation map

| Doc | Purpose | Best for |
|---|---|---|
| [INSTALL.md](INSTALL.md) | Full installation, config, run, troubleshooting | setup/operators |
| [DEMO_DATA.md](DEMO_DATA.md) | Demo/seed data details and reseed instructions | testing/demo |
| [business.md](business.md) | Business/use-case/sales guide (scenarios, value, appendix examples) | owners/stakeholders |
| [tech-doc.md](tech-doc.md) | Technical architecture (C4/UML/state/sequence, math proof, setup) | developers/architects |
| [kids-guide.md](kids-guide.md) | Simple teaching version (kids/adults, same math) | training/all ages |
| [MATH_PROOF.md](MATH_PROOF.md) | Money math proof with worked examples for all features | audit/trust/training |
| [TECH_STACK_PROTOCOLS.md](TECH_STACK_PROTOCOLS.md) | Current protocols/tech and swap-out options | tech decisions |

---

## Tech stack

- **Backend:** Java 25, Spring Boot 4.1.2, Spring Web/Security/Data JPA
- **DB:** SQLite (JDBC) + Hibernate
- **Frontend:** React 19, Vite, i18next
- **PDF:** OpenPDF
- **Logging:** SLF4J/Logback (+ audit log file)

See **[TECH_STACK_PROTOCOLS.md](TECH_STACK_PROTOCOLS.md)** for details.

---

## Core money math (source of truth)

```text
received         = Σ payments
balance          = grossTotal - received
passThroughs     = Σ pass-through lines (neutral, not owner income)
netBeforeOwnerTax = grossTotal - passThroughs - costs - ownerExpenses
```

Cash forecast uses **unpaid balance** for **Active/Paid** bookings, with expected date = **due date** (or **arrival date** as fallback/estimated).

---

## Development

### Backend tests

```bash
mvn test
```

### Frontend tests / i18n check

```bash
cd frontend
npm test
npm run check:translations
```

### Tech doc packaging (Maven)

Maven copies `tech-doc.md` into `target/classes/static/docs/tech-doc.md` during `process-resources`.

---

## Project structure (high level)

```text
.
├── src/main/java/com/leonsoft/     # Spring Boot backend
├── src/main/resources/             # config, logback, static/public assets
├── frontend/                       # React/Vite frontend source
├── pom.xml                         # Maven build
├── bookings.db                     # local SQLite DB (dev)
├── README.md
├── INSTALL.md
├── DEMO_DATA.md
├── business.md
├── tech-doc.md
├── kids-guide.md
├── MATH_PROOF.md
└── TECH_STACK_PROTOCOLS.md
```

---

## Status / next improvements

- Add Flyway for schema migrations (recommended before long-term prod evolution)
- Consider PostgreSQL for multi-user deployments
- Optional: generate business docs from tech docs (mapper/single-source) — planned

---

## License / ownership

Internal project (Karpathos Bookings / AssetFlow). Add license terms here if/when needed.
