# Reverse-engineering checklist (predictable)

Use this to extract specs from existing code without breaking behavior.

## Per flow checklist

- [ ] Identify entry points (screen, button, API call)
- [ ] Identify backend endpoint/controller
- [ ] Identify service rules/validations/calculations
- [ ] Identify persistence effects
- [ ] Identify permissions (UI + backend)
- [ ] Identify user-visible states (loading/empty/error/success)
- [ ] Write/confirm BSpec rule IDs (`RUL-*`)
- [ ] Write/confirm scenario IDs (`SCN-*`)
- [ ] Link tests or mark gap
- [ ] Record ambiguity as decision (`DEC-*`)

## Project hotspots (start here)

| Flow | UI | API | Service/Rule |
|---|---|---|---|
| Booking create/update/delete | `frontend/src/components/BookingPage.jsx`, `BookingForm.jsx` | `BookingsRestController` | `BookingsService`, `BookingOverlapChecker` |
| Dashboard + housekeeping | `frontend/src/components/DashboardPage.jsx` | `RoomController.updateHousekeeping` | `RoomService.updateHousekeeping` |
| Reports/export | `frontend/src/components/ReportsPage.jsx` | `BookingsRestController.exportToPDF` | `BookingReportService` |
| Users/roles | `frontend/src/components/admin/UserManagement.jsx` | `UserRestController` | `UserRestController` + `UserRepository` |
| Auth/session | login page / SPA bootstrap | `/login`, `/logout`, `/api/v1/csrf` | `SecurityConfig` |

## Output quality bar

A flow is "modeled" when a new engineer/AI can answer from specs:
- what it does,
- who can do it,
- what rules apply,
- what can fail,
- what tests prove it.
