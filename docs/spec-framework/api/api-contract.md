# API Contract (extracted from current Spring app)

Base path: `/api/v1`  
Auth: Spring session form login + CSRF cookie/header for mutating requests.  
Default error/validation behavior: Spring/Jakarta validation + controller/service status exceptions.

## Auth / Session

| ID | Method | Path | Roles | Notes |
|---|---|---|---|---|
| API-AUTH-001 | GET | `/login` | public | Login page/form |
| API-AUTH-002 | POST | `/login` | public | Form login |
| API-AUTH-003 | POST | `/logout` | authenticated | 204 on success |
| API-AUTH-004 | GET | `/api/v1/csrf` | authenticated | CSRF token for SPA |

## Bookings

| ID | Method | Path | Roles | Contract |
|---|---|---|---|---|
| API-BOOKING-001 | GET | `/api/v1/booking/getAll` | ADMIN, OPERATOR, GUEST | List bookings ordered by start date (enriched names) |
| API-BOOKING-002 | POST | `/api/v1/booking/save` | ADMIN, OPERATOR | Create booking; backend validates/normalizes/calculates |
| API-BOOKING-003 | PUT | `/api/v1/booking/update` | ADMIN, OPERATOR | Update booking; preserves owner/requestDateTime |
| API-BOOKING-004 | POST | `/api/v1/booking/delete` | ADMIN, OPERATOR | Body `{id}`; deletes booking |
| API-BOOKING-005 | GET | `/api/v1/booking/export/pdf` | ADMIN | Export filtered PDF report |

**Booking request (key fields):** `name,numOfGuests,agency,roomId,startDate(dd/MM/yyyy),endDate(dd/MM/yyyy),status,charge,commission,received,dueDate,...`  
**Booking response adds:** `numOfNights,rentalTax,balance,rentalSubTotal,roomName,customerTypeName,requestDateTime`.

## Rooms / Housekeeping

| ID | Method | Path | Roles | Contract |
|---|---|---|---|---|
| API-ROOM-001 | GET | `/api/v1/rooms` | ADMIN, OPERATOR, GUEST | List rooms/resources |
| API-ROOM-002 | POST | `/api/v1/rooms` | ADMIN | Create room |
| API-ROOM-003 | PUT | `/api/v1/rooms/{id}` | ADMIN | Update room |
| API-ROOM-004 | DELETE | `/api/v1/rooms/{id}` | ADMIN | Delete (blocked if used by bookings) |
| API-ROOM-005 | PUT | `/api/v1/rooms/{id}/housekeeping` | ADMIN, OPERATOR | Update housekeeping status only |

## Reference Data

| ID | Method | Path | Roles |
|---|---|---|---|
| API-CUST-001..004 | GET/POST/PUT/DELETE | `/api/v1/customer-types...` | GET all roles; mutations ADMIN |
| API-AGENCY-001..004 | GET/POST/PUT/DELETE | `/api/v1/booking-agencies...` | GET all roles; mutations ADMIN |
| API-GUESTCOUNT-001..004 | GET/POST/PUT/DELETE | `/api/v1/guest-count-options...` | GET all roles; mutations ADMIN |
| API-SET-001 | GET | `/api/v1/settings/availability` | ADMIN, OPERATOR, GUEST |

## Users / Support

| ID | Method | Path | Roles |
|---|---|---|---|
| API-USER-001 | GET | `/api/v1/users` | ADMIN |
| API-USER-002 | GET | `/api/v1/users/me` | authenticated |
| API-USER-003 | POST | `/api/v1/users` | ADMIN |
| API-USER-004 | GET | `/api/v1/users/{id}` | ADMIN |
| API-USER-005 | PUT | `/api/v1/users/{id}` | ADMIN |
| API-USER-006 | DELETE | `/api/v1/users/{id}` | ADMIN |
| API-SUP-001 | GET | `/api/v1/app-info` | authenticated |
| API-SUP-002 | GET | `/api/v1/diagnostics` | ADMIN |
| API-SUP-003 | GET | `/api/v1/support-bundle` | ADMIN |

## Contract rules

- **API-CON-001:** Deny-by-default for unmapped endpoints.
- **API-CON-002:** UI role checks are UX only; server enforces authZ.
- **API-CON-003:** Mutations require CSRF.
- **API-CON-004:** Booking money/overlap are server-authoritative.
- **API-CON-005:** Backward-compatible changes preferred (additive fields). Breaking changes require `DEC-*` decision + migration note.
