# UDML v0.1 (Unified Domain / UI / API / Data Mapping Language)

**Status:** draft (isolated spec, no runtime impact)  
**Location:** `udml-standalone/UDML-v0.1.md` (single-file spec)  
**Style:** lightweight YAML/JSON-first; human-readable, machine-checkable.

## 1. Purpose

UDML defines a predictable mapping from **input** (business intent/rules) to **output** (UI, API, DB, tests, workflows) for simple business domains (bookings, resources, appointments, events, permits).

It bridges:
- Domain model (what the business means)
- UI/UX (what users see/do)
- API (what systems call)
- DB (what is stored)
- UML behavior (state/data actions)
- Event messaging (inter-subsystem communication)

## 2. Design principles

- **Lightweight:** one spec, small vocabulary, YAML/JSON.
- **Composable:** map to existing standards where they fit; do not replace them.
- **Predictable:** same input shape -> same output artifacts.
- **Traceable:** every field/action has IDs and rule links.
- **Reversible:** can be extracted from existing code and used to generate new work.
- **Governed:** legal/tax/external rule changes require source, effective date, simulation, approval.

## 3. Maps to existing standards (use, don't reinvent)

| UDML part | Maps to / reuses | Notes |
|---|---|---|
| Field types/validation | **JSON Schema** | Use JSON Schema keywords/types where possible (`string`, `integer`, `format: email/date`, `required`, `enum`, `minimum`, etc.). |
| Form UI layout | **JSON Forms** concept (`schema` + `uischema`) | UDML screen/component can emit JSON Schema + UI Schema for forms. |
| REST API | **OpenAPI 3.x** | UDML REST resources/operations map to OpenAPI paths/methods/schemas. |
| SOAP API | **WSDL/SOAP 1.1/1.2** (variant) | Same domain operation mapped to SOAP service/operation/messages/faults. |
| Data model | **UML Class Diagram** | Entities/fields/relations. |
| Behavior | **UML State Machine** | Entity lifecycle + guards/actions/events. |
| IDs/rules | BSpec-style IDs | `RUL-*`, `SCN-*`, `UI-*`, `API-*`, `DB-*`, `EVT-*`. |

## 4. Scope (v0.1)

- **API:** REST and SOAP variants only.
- **DB:** SQL first (tables/columns/keys/indexes). Document DB later as extension.
- **UI:** common Windows/business-app components; most complex = `CrudTable` and `Timeline`.
- **Domain:** simple business domains (Booking/Resource/User style).

---

## 5. UDML language (shape)

```yaml
udml: "0.1"
system:
  id: leon-bookings
  name: Leon Bookings
  domain: accommodation-booking
  version: "2.0.2"

standards:
  data_schema: JSON-Schema/draft-2020-12
  form_ui: JSON-Forms-compatible
  api:
    rest: OpenAPI-3.x
    soap: WSDL-1.1/SOAP-1.2
  db: SQL
  behavior: UML-state-machine
  structure: UML-class-diagram
  integration: event-messaging

# 1) DOMAIN / DATA
entities:
  Booking:
    id: DOM-ENT-BOOKING
    table: bookings
    fields:
      id: { type: string, format: uuid, key: true, ui: ReadOnlyField, api: readOnly }
      name: { type: string, required: true, maxLength: 120, ui: TextField }
      numOfGuests: { type: integer, required: true, minimum: 1, ui: SelectLOV }
      roomId: { type: EntityRef(Room), required: true, ui: SelectLOV, lookup: Room.id->Room.name }
      startDate: { type: date, required: true, ui: DateField }
      endDate: { type: date, required: true, ui: DateField }
      status: { type: enum, values: [active, paid, cancelled], required: true, ui: SelectLOV }
      charge: { type: money, currency: EUR, scale: 2, ui: NumberField }
      received: { type: money, currency: EUR, scale: 2, ui: NumberField }
      commission: { type: money, currency: EUR, scale: 2, ui: NumberField }
      rentalTax: { type: money, currency: EUR, scale: 2, computed: true, ui: ReadOnlyField }
      balance: { type: money, currency: EUR, scale: 2, computed: true, ui: ReadOnlyField }
    rules: [RUL-BOOKING-001, RUL-BOOKING-002, RUL-BOOKING-003, RUL-BOOKING-004]

# 2) RULES (business/domain)
rules:
  - id: RUL-BOOKING-003
    type: invariant
    text: "Active/paid bookings for same room must not overlap when overlap prevention is enabled."
    severity: error

# 3) UI/UX
screens:
  - id: UI-SCR-BOOKINGS
    route: "/?type=rooms"
    roles: { view: [ADMIN,OPERATOR,GUEST], edit: [ADMIN,OPERATOR] }
    components:
      - id: UI-CMP-BOOKING-FORM
        type: Form
        entity: Booking
        actions: [create, update, delete, reset]
      - id: UI-CMP-BOOKING-TIMELINE
        type: Timeline
        entity: Booking
        groupBy: roomId
        start: startDate
        end: endDate

# 4) API (REST + SOAP variants)
apis:
  rest:
    resources:
      - entity: Booking
        basePath: /api/v1/booking
        operations:
          - { id: API-BOOKING-001, op: list, method: GET, path: /getAll }
          - { id: API-BOOKING-002, op: create, method: POST, path: /save }
  soap:
    services:
      - entity: Booking
        portType: BookingPort
        operations:
          - { id: API-BOOKING-001S, op: list, soapAction: "booking/list", input: ListBookingsRequest, output: ListBookingsResponse }
          - { id: API-BOOKING-002S, op: create, soapAction: "booking/create", input: CreateBookingRequest, output: BookingResponse, faults: [ValidationFault, ConflictFault] }

# 5) DB (SQL first)
db:
  engine: sql
  tables:
    - name: bookings
      entity: Booking
      primaryKey: [id]
      columns:
        - { name: id, type: TEXT, nullable: false }
        - { name: room_id, type: TEXT, nullable: false, fk: rooms.id }
        - { name: start_date, type: TEXT, nullable: false }
      indexes:
        - { name: idx_bookings_room_dates, columns: [room_id, start_date, end_date] }

# 6) UML / STATE / DATA ACTIONS
uml:
  class_diagram: "see section 9"
  state_machines: "see section 9"
  data_actions: "see section 9"

# 7) EVENTS / SUBSYSTEM MESSAGING
events:
  - { id: EVT-BOOKING-CREATED, producer: booking-service, consumers: [reporting-service], payload: { bookingId: string } }
```

---

## 6. UI component catalog (v0.1, Windows/common business)

Use common components first; keep custom components rare.

| Component | Data types | Use | Notes |
|---|---|---|---|
| `Label` | text | field/section label | accessibility label required |
| `TextField` | Text, Email, Phone, Password | single-line input | password masked |
| `TextArea` | LongText | notes/comments | multiline |
| `NumberField` | Integer, Decimal, Money | numeric input | min/max/step/currency |
| `DateField` | Date | date input | ISO in state; display locale |
| `DateTimeField` | DateTime | timestamp input | optional in v0.1 |
| `Checkbox` | Boolean | yes/no |  |
| `RadioGroup` | Enum/LOV (small) | exclusive choice | <= 5 options |
| `SelectLOV` | Enum/LOV/EntityRef | dropdown list of values | can be static or API-loaded |
| `ComboBox` | LOV/Text | searchable select | optional |
| `ReadOnlyField` | Computed/Text/Money | calculated/display-only | no user edit |
| `Button` | command | action | save/cancel/delete/search |
| `LinkButton` | navigation | open/export | URL/action |
| `FeedbackBanner` | status | success/error/info | role=status/alert |
| `ConfirmDialog` | command | destructive confirmation | modal |
| `SummaryCards` | aggregates | KPI values | dashboard |
| `FilterBar` | mixed | search/filter controls | composes inputs/buttons |
| `CrudTable` **(complex/common)** | Collection<Entity> | list + row actions | paging/sort/filter optional |
| `Timeline` **(most complex)** | Collection<Entity> + Date range + group key | schedule/resource view | drag/zoom/select/search |

### Windows-style mapping (familiar names)

| UDML | Windows/Web equivalent |
|---|---|
| TextField | TextBox |
| TextArea | Multiline TextBox |
| NumberField | NumericUpDown/TextBox |
| DateField | DatePicker |
| Checkbox | CheckBox |
| RadioGroup | RadioButton group |
| SelectLOV | ComboBox/DropDownList |
| ReadOnlyField | Label/ReadOnly TextBox |
| Button | Button |
| CrudTable | DataGrid/ListView |
| Timeline | custom schedule control (complex) |

---

## 7. API mapping (REST and SOAP only)

The same domain operation is defined once, then exposed as REST and/or SOAP.

```yaml
apis:
  rest:
    conventions:
      style: resource-oriented
      format: json
      errors: problem-details-or-json-error
      auth: session-or-token
    resources:
      - entity: Booking
        basePath: /api/v1/booking
        operations:
          - id: API-BOOKING-001
            op: list
            method: GET
            path: /getAll
            request: {}
            response: Booking[]
            roles: [ADMIN, OPERATOR, GUEST]
          - id: API-BOOKING-002
            op: create
            method: POST
            path: /save
            request: BookingCreateRequest
            response: Booking
            roles: [ADMIN, OPERATOR]
            rules: [RUL-BOOKING-001, RUL-BOOKING-002, RUL-BOOKING-003, RUL-BOOKING-004]

  soap:
    conventions:
      style: document-literal
      format: xml
      wsdl: generated-or-maintained
    services:
      - entity: Booking
        service: BookingService
        portType: BookingPort
        binding: BookingSoapBinding
        operations:
          - id: API-BOOKING-001S
            op: list
            soapAction: "urn:booking:list"
            input: ListBookingsRequest
            output: ListBookingsResponse
            faults: [AuthFault]
          - id: API-BOOKING-002S
            op: create
            soapAction: "urn:booking:create"
            input: CreateBookingRequest
            output: CreateBookingResponse
            faults: [ValidationFault, ConflictFault, AuthFault]
```

**Mapping rule:** `op` is canonical (`list/create/update/delete/command`); REST path/method and SOAP action/message are transport bindings.

---

## 8. DB mapping (SQL first)

SQL is the initial persistence model. Document DB can be added later as another binding (same entity/fields).

```yaml
db:
  engine: sql   # v0.1 = sql only (documentdb later)
  naming: snake_case
  tables:
    - name: bookings
      entity: Booking
      primaryKey: [id]
      columns:
        - { name: id, type: TEXT, nullable: false, map: Booking.id }
        - { name: room_id, type: TEXT, nullable: false, map: Booking.roomId, fk: rooms.id }
        - { name: start_date, type: TEXT, nullable: false, map: Booking.startDate }
        - { name: end_date, type: TEXT, nullable: false, map: Booking.endDate }
        - { name: status, type: TEXT, nullable: false, map: Booking.status }
        - { name: charge_cents, type: INTEGER, nullable: true, map: Booking.charge }
        - { name: balance_cents, type: INTEGER, nullable: true, map: Booking.balance }
      indexes:
        - { name: idx_bookings_room_dates, columns: [room_id, start_date, end_date] }

  documentdb_extension: # future (not active in v0.1)
    enabled: false
    note: "Map same entities to collections/documents; keep entity IDs/rules unchanged."
```

---

## 9. UML + state machines + data-field actions

### 9.1 UML class diagram (domain structure)

```mermaid
classDiagram
  class User {
    +int id
    +string username
    +string role
    +bool active
  }
  class Room {
    +string id
    +string name
    +bool active
    +money rentalTaxPerNight
    +HousekeepingStatus housekeepingStatus
  }
  class Booking {
    +string id
    +date startDate
    +date endDate
    +BookingStatus status
    +money charge
    +money received
    +money commission
    +money rentalTax
    +money balance
  }
  User "1" --> "0..*" Booking : creates
  Room "1" --> "0..*" Booking : reserved_for
```

### 9.2 UML state machine (behavior)

```mermaid
stateDiagram-v2
  [*] --> active: create
  active --> paid: mark_paid [balance <= 0]
  active --> cancelled: cancel
  paid --> cancelled: cancel
  paid --> active: reopen
  cancelled --> active: reopen
```

### 9.3 Data-field actions (UI/API/DB/rule effect per field)

```yaml
data_actions:
  - entity: Booking
    field: startDate
    on_change:
      - action: recalc
        target: numOfNights
      - action: recalc
        target: rentalTax
      - action: recalc
        target: balance
      - action: validate
        rule: RUL-BOOKING-002
      - action: query
        api: API-BOOKING-001
        purpose: "check overlap candidates / unavailable rooms"

  - entity: Booking
    field: status
    on_change:
      - action: validate_transition
        state_machine: WF-BOOKING-LIFECYCLE
      - action: set_ui_state
        when: "status == cancelled"
        effect: "move record to cancelled timeline group"

  - entity: Room
    field: housekeepingStatus
    on_change:
      - action: command
        api: API-ROOM-005
      - action: emit_event
        event: EVT-ROOM-HOUSEKEEPING-UPDATED
```

This is the key “field-level” bridge: it tells UI, API, and domain logic what happens when data changes.

---

## 10. Subsystems and event messaging (inter-subsystem communication)

Use events for cross-subsystem communication (not direct tight coupling). Good for bookings/resources, clinics, events, government workflows.

```yaml
subsystems:
  - id: SUB-BOOKING
    name: Booking Service
    owns: [Booking]
  - id: SUB-RESOURCE
    name: Resource/Room Service
    owns: [Room]
  - id: SUB-REPORT
    name: Reporting Service
    owns: [ReportSnapshot]
  - id: SUB-NOTIFY
    name: Notification Service
    owns: [Message]

events:
  - id: EVT-BOOKING-CREATED
    producer: SUB-BOOKING
    consumers: [SUB-REPORT, SUB-NOTIFY]
    payload:
      bookingId: string
      roomId: string
      startDate: date
      endDate: date
      status: enum
    delivery: at-least-once
    idempotency_key: bookingId+eventId

  - id: EVT-BOOKING-UPDATED
    producer: SUB-BOOKING
    consumers: [SUB-REPORT]
    payload: { bookingId: string, changedFields: string[] }

  - id: EVT-ROOM-HOUSEKEEPING-UPDATED
    producer: SUB-RESOURCE
    consumers: [SUB-BOOKING, SUB-NOTIFY]
    payload: { roomId: string, housekeepingStatus: enum, updatedAt: datetime }
```

**Rule:** Commands are synchronous API calls inside a subsystem boundary when immediate validation is needed; domain changes publish events for other subsystems.

---

## 11. Concrete example (simple business domain: Room Booking)

### A. Input you give

```yaml
change_request:
  domain: room-booking
  goal: "Receptionist creates/updates room bookings and sees schedule."
  users: [ADMIN, OPERATOR, GUEST]
  rule: "Active/paid bookings cannot overlap for same room."
  fields:
    - name (Text, required)
    - room (LOV Room)
    - startDate/endDate (Date)
    - status (Enum: active,paid,cancelled)
    - charge/received/commission (Money)
  ui: "Form + CRUD table + Timeline"
  api: "REST and SOAP"
  db: "SQL"
```

### B. Output you get (predictable)

1. **Domain model** (entities/fields/rules): Booking/Room/User + `RUL-BOOKING-001..004`.
2. **UI spec**: `BookingForm` (TextField/SelectLOV/DateField/NumberField/ReadOnlyField) + `CrudTable` + `Timeline`.
3. **API spec**:
   - REST: `GET /api/v1/booking/getAll`, `POST /save`, `PUT /update`, `POST /delete`
   - SOAP: `BookingService.list/create/update/delete` with faults.
4. **DB SQL spec**: `bookings` table, FKs/indexes, money as integer cents.
5. **UML**: class diagram + booking state machine.
6. **Data actions**: date change recalculates nights/tax/balance and checks overlap.
7. **Events**: `BookingCreated/Updated` published to reporting/notification.
8. **Test scenarios**: overlap conflict, cancelled no-block, balance calculation.

---

## 12. Mapping to this project's current implementation (evidence)

| UDML | Current project |
|---|---|
| BookingForm | `frontend/src/components/BookingForm.jsx` |
| CrudTable (users/options) | `frontend/src/components/admin/UserManagement.jsx`, `BookingOptionsPage.jsx` |
| Timeline (complex) | `frontend/src/components/BookingTimeline.jsx` |
| Dashboard SummaryCards/StatusSelect | `frontend/src/components/DashboardPage.jsx` |
| REST Booking API | `/api/v1/booking/*` (`BookingsRestController`) |
| REST Room/Housekeeping API | `/api/v1/rooms/*` (`RoomController`) |
| SQL persistence | JPA entities + SQLite (`bookings.db`) |
| State/rules | `BookingStatus`, `BookingsService`, `BookingOverlapChecker` |

This file is the isolated, reusable spec. It can be split later into generated OpenAPI/JSON Schema/JSON Forms artifacts, but the source mapping remains lightweight.
