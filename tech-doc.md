# AssetFlow (Karpathos Bookings) — Technical Document

**Document type:** Developer / architect reference  
**Tone:** precise, implementation-focused  
**Use this for:** setup, architecture, models, flows, and technical proof.

> **Executive summary (technical):** AssetFlow is a Java 25 / Spring Boot 4.1.2 monolith with a React 19 SPA frontend. It uses SQLite (JPA/Hibernate) for persistence, session-cookie auth (Spring Security), JSON REST APIs, Logback logging, and OpenPDF for report exports. Core domain is generic `Asset + Booking + FinancialLine`, enabling rooms/boats/bikes with one ledger and consistent money math.

---

## 1. Scope and KISS principles

- **One deployable app** (single jar, embedded Tomcat).
- **One domain model** for all asset types (rooms/boats/bikes).
- **One financial ledger** (`financial_lines`) for payments/costs/pass-throughs/expenses.
- **No microservices, no message broker, no external integrations** (by design).
- **Honest limits:** SQLite single-node, `ddl-auto=update` (no Flyway yet), session auth.

---

## 2. System setup (how to run)

### Runtime
- Java 25
- Maven build (`mvn clean package`)
- Spring Boot app (`com.leonsoft.Application`)
- Default port: `8080` (prod binds `127.0.0.1` by default)

### Data
- SQLite DB file: `jdbc:sqlite:bookings.db` (configurable via `APP_DB_URL`)
- JPA dialect: `org.hibernate.community.dialect.SQLiteDialect`
- Schema: `spring.jpa.hibernate.ddl-auto=update`

### Frontend
- React 19 + Vite source in `frontend/`
- Built static assets served from classpath `/public`

### Logs
- Logback console logs
- Audit file: `logs/audit.log` (rolling, size/time based)

---

## 3. C4 model (PlantUML)

### C4 Context

```plantuml
@startuml
!include https://raw.githubusercontent.com/plantuml-stdlib/C4-PlantUML/master/C4_Context.puml
LAYOUT_WITH_LEGEND()
Person(owner, "Owner/Manager", "Runs bookings and checks money")
System(app, "AssetFlow", "Bookings + money ledger + reports")
System_Ext(browser, "Web Browser", "React SPA UI")
SystemDb(sqlite, "SQLite DB File", "bookings.db")

Rel(owner, browser, "Uses")
Rel(browser, app, "HTTP/JSON + session cookie", "HTTPS via proxy in prod")
Rel(app, sqlite, "JDBC/JPA", "SQL")
@enduml
```

### C4 Container

```plantuml
@startuml
!include https://raw.githubusercontent.com/plantuml-stdlib/C4-PlantUML/master/C4_Container.puml
LAYOUT_WITH_LEGEND()
Person(user, "User (Admin/Operator/Guest)")
System_Boundary(s1, "AssetFlow Monolith") {
  Container(spa, "React SPA", "React/Vite", "Dashboard, Bookings, Reports UI")
  Container(api, "Spring Boot API", "Spring MVC + Security + JPA", "Business logic, REST, PDF export")
  ContainerDb(db, "SQLite", "SQLite file", "Assets, bookings, financial lines, users, report defs")
  Container(logs, "Logback/Audit", "Logback", "Console + logs/audit.log")
}
Rel(user, spa, "Uses", "Browser")
Rel(spa, api, "JSON/HTTP /api/v1/*", "Session cookie + CSRF")
Rel(api, db, "Reads/Writes", "JPA/Hibernate/JDBC")
Rel(api, logs, "Writes logs/audit events")
@enduml
```

### C4 Component (backend)

```plantuml
@startuml
!include https://raw.githubusercontent.com/plantuml-stdlib/C4-PlantUML/master/C4_Component.puml
LAYOUT_WITH_LEGEND()
Container_Boundary(api, "Spring Boot API") {
  Component(security, "SecurityConfig", "Spring Security", "Form login, roles, CSRF, deny-by-default")
  Component(controllers, "REST Controllers", "Spring MVC", "Bookings/Assets/Reports/Options endpoints")
  Component(services, "Domain Services", "Java services", "Bookings, financial ledger, reports, assets")
  Component(repos, "Repositories", "Spring Data JPA", "CRUD/query")
  Component(pdf, "PDF Exporters", "OpenPDF", "Booking/profit/cash forecast PDFs")
}
ContainerDb(db, "SQLite", "DB")
Rel(security, controllers, "Protects")
Rel(controllers, services, "Calls")
Rel(services, repos, "Uses")
Rel(repos, db, "SQL/JDBC")
Rel(services, pdf, "Generates exports")
@enduml
```

---

## 4. Domain model (class diagram)

```plantuml
@startuml
skinparam classAttributeIconSize 0
class Asset {
  id: String
  assetType: String
  name: String
  active: boolean
  attributes: Map<String,String>
}
class Booking {
  id: String
  assetId: String
  assetType: String
  startDate: LocalDate
  endDate: LocalDate
  grossTotal: BigDecimal
  dueDate: LocalDate
  status: BookingStatus
  receivedTotal*: BigDecimal
  balance*: BigDecimal
}
class FinancialLine {
  id: String
  kind: PAYMENT|COST|PASSTHROUGH|EXPENSE
  bookingId: String
  assetId: String
  amount: BigDecimal
  lineDate: LocalDate
  category/name/method
}
class FeeRule {
  id: String
  assetType
  name
  amountPerNight
  active
}
class User {
  id
  username
  role: ADMIN|OPERATOR|GUEST
}

Asset "1" <-- "many" Booking : assetId
Booking "1" <-- "many" FinancialLine : booking lines
Asset "1" <-- "many" FinancialLine : expense lines
FeeRule ..> Booking : suggests pass-throughs
User ..> Booking : operates
note right of Booking
*receivedTotal/balance are computed
from financial lines (not stored totals)
end note
@enduml
```

---

## 5. Booking state model

```plantuml
@startuml
[*] --> ACTIVE : create booking
ACTIVE --> PAID : fully paid / mark paid
ACTIVE --> CANCELLED : cancel
PAID --> CANCELLED : cancel (if allowed by flow)
ACTIVE --> CLOSED : close
PAID --> CLOSED : close
CANCELLED --> [*]
CLOSED --> [*]

note right of ACTIVE
Bookable revenue: ACTIVE, PAID
Blocks availability: ACTIVE, PAID, CLOSED
Expected cash: ACTIVE/PAID with balance > 0
end note
@enduml
```

---

## 6. Inter-communication / sequence models

### 6.1 UI → API (booking save)

```plantuml
@startuml
actor User
participant "React SPA" as SPA
participant "Spring Security" as Sec
participant "BookingsRestController" as C
participant "BookingsService" as S
participant "FinancialLedgerService" as L
database "SQLite" as DB

User -> SPA : Save booking
SPA -> Sec : POST /api/v1/booking/save (session + CSRF)
Sec -> C : authorized
C -> S : create/update(request)
S -> DB : save booking
S -> L : replace financial lines
L -> DB : save financial_lines
S -> L : loadTotals(booking)
L -> DB : sum PAYMENT/COST/PASSTHROUGH
S --> C : booking + totals
C --> SPA : BookingResponse JSON
SPA --> User : updated UI
@enduml
```

### 6.2 Cash forecast report (frontend computation)

```plantuml
@startuml
actor Owner
participant "ReportsPage" as UI
participant "reportLogic.buildCashForecast" as Calc
participant "GET /api/v1/booking/getAll" as API

Owner -> UI : Open Cash forecast
UI -> API : fetch bookings
API --> UI : bookings (gross/received/balance/dueDate)
UI -> Calc : buildCashForecast(bookings,horizon,today)
Calc --> UI : rows + overdue + totals + horizonTotals
UI --> Owner : cards/table/export PDF link
@enduml
```

---

## 7. Money math proof (core invariant)

### 7.1 Source-of-truth formulas (from code)

```text
receivedTotal    = Σ(financial_lines where kind = PAYMENT)
costsTotal       = Σ(financial_lines where kind = COST)
passThroughTotal = Σ(financial_lines where kind = PASSTHROUGH)
ownerExpenses    = Σ(financial_lines where kind = EXPENSE)

balance          = grossTotal - receivedTotal
netBeforeOwnerTax = grossTotal - passThroughTotal - costsTotal - ownerExpenses
```

Code references:
- `FinancialLedgerService.loadTotals()`: computes received/cost/pass-through and `balance = gross - received`
- `BookingResponse.netAfterBookingCosts()`: `gross - passThroughs - costs`
- `FinancialReportsController.profit()`: net before owner tax includes owner expenses

### 7.2 Worked proof example

Input:
- gross = 500.00
- payments = 200.00 + 100.00 = 300.00
- costs = 25.00
- pass-through = 10.00
- owner expenses = 0.00

Calculations:
- received = 300.00
- balance = 500.00 - 300.00 = **200.00** (expected inflow)
- net = 500.00 - 10.00 - 25.00 - 0.00 = **465.00**

Checks:
- balance >= 0 when not overpaid
- pass-through is excluded from owner net (neutral)
- no double counting: booking costs come from COST lines; owner expenses from EXPENSE lines

### 7.3 Cash forecast proof

For each booking:
```text
eligible = status in {ACTIVE, PAID} AND balance > 0
expectedDate = dueDate if present else startDate (estimated)
overdue = expectedDate < today
inWindow(from,to) = from <= expectedDate <= to
```

This is a deterministic projection of unpaid balances, not a guessing model.

---

## 8. API / communication contracts (summary)

| Interface | Protocol | Auth | Purpose |
|---|---|---|---|
| Browser UI | HTTP + HTML/JS/CSS static assets | session | SPA load |
| `/api/v1/*` | HTTP JSON | session + CSRF for writes | app operations |
| `/login`, `/logout` | HTTP form/session | Spring Security | authentication |
| `/actuator/health,info` | HTTP JSON | ADMIN | ops health |
| DB | JDBC (SQLite) | local file access | persistence |
| Logs | local file/stdout | filesystem | audit/diagnostics |

---

## 9. Reports & GUI design (technical)

### GUI areas
- **Dashboard:** arrivals/departures/stayovers, needs attention, housekeeping, cash forecast cards.
- **Bookings/Calendar:** create/edit bookings, money lines.
- **Reports:** Bookings / Cash forecast / Profit / Compliance.
- **Options:** assets, fee rules, users/config.

### Report design rules
- Same money legend: `↑ inflow`, `↓ outflow`, `• neutral/pass-through`.
- Totals always visible.
- Date basis shown (due date vs arrival estimate).
- PDF export for business sharing.

---

## 10. Setup / deployment view (ASCII)

```text
                 (optional HTTPS)
Internet/User ---> Reverse Proxy (Nginx/Caddy) ---> AssetFlow Jar (Spring Boot :8080)
                                                       |            |
                                                       |            +--> logs/audit.log
                                                       |
                                                       +--> bookings.db (SQLite)

Build:
frontend (Vite) --> public/static assets --> Maven package --> single runnable jar
```

---

## 11. Quality / constraints

| Constraint | Current state | Risk | Practical next step |
|---|---|---|---|
| Single-node DB | SQLite file | concurrent write limits | PostgreSQL for multi-user |
| Schema migration | Hibernate update | uncontrolled schema drift over time | Flyway |
| Auth | Session cookie local users | no SSO | OIDC if needed |
| TLS | external proxy | misconfig risk | enforce HTTPS + secure cookies |
| Tests | JUnit + Vitest | no full browser E2E | add smoke E2E for critical flows |

---

## Appendix B — Scenarios mapped to technical flow

| Scenario | API/data path |
|---|---|
| Create booking | SPA -> `POST /api/v1/booking/save` -> Booking + FinancialLines -> DB |
| Record payment | booking financial line kind `PAYMENT` -> totals recomputed |
| Cash forecast | `GET /api/v1/booking/getAll` -> frontend `buildCashForecast()` / PDF endpoint |
| Profit report | `GET /api/v1/financial-reports/profit` aggregates bookings+lines |
| Statutory room report | `GET /api/v1/financial-reports/str-declarations` or `/climate-fee` (rooms) |

---

## Appendix C — Doc generation note

- **Current:** `tech-doc.md` is the technical source document.
- **Maven (now):** `mvn` build copies `tech-doc.md` into packaged static docs (`target/classes/static/docs/tech-doc.md`) during `process-resources`.
- **Planned (later):** create a mapper/generator to produce business-layer docs from `tech-doc.md` (single-source, consistent docs).
