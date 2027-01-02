# Notes — Security / Enterprise Protocol Fit (Discussion)

_Date: 2026 context (workspace date: 2027-01-02)_

## 1) Is this app a good cybersecurity candidate?

**Yes (good candidate for a lightweight security review/hardening).**

Why:
- Handles **sensitive data**: guest PII (name/phone/email), booking history, financial records.
- Handles **money-related workflows**: payments, balances, expenses, pass-throughs, forecasts, exports.
- Has **auth/roles** (admin/operator/guest) and admin-only financial/report endpoints.
- Has **web attack surface**: login, JSON API, PDF exports/downloads, public docs.
- Typical deployment is **self-hosted** (VPS/local server), where misconfiguration is common.

### Recommended security focus (KISS, high value)
- Auth/session: strong passwords, MFA/SSO option later, secure cookies (`SESSION_COOKIE_SECURE=true` behind HTTPS), CSRF/session hardening.
- Authorization: verify role checks on every sensitive endpoint/export/download.
- Data protection: DB file permissions, encrypted backups, secrets via env vars.
- Input/output safety: validation, safe PDF/HTML rendering, path safety.
- Ops: HTTPS reverse proxy, firewall, least-privilege OS user, dependency updates/scans.
- Auditability: log/audit money/booking changes, logins, exports.

## 2) How many similar apps exist? (rough estimate)

_Not exact (no single global registry). Rough order-of-magnitude estimate:_
- **Very similar** (small self-hosted rental booking + simple finance ledger, rooms/boats/bikes, custom/small-vendor): **~50k–300k** worldwide.
- **Broader SMB booking/management apps** (including custom internal tools): **~1M–5M+**.

Reasoning: large long tail of small rental/hospitality operators; many use SaaS, but many also use spreadsheets/custom/local tools.

## 3) Protocols we use now (enterprise/gov fit)

| Current protocol/pattern | Enterprise/gov fit | Notes |
|---|---|---|
| HTTP/HTTPS + JSON REST (Spring MVC) | Very common | Good default for web/internal integrations. |
| Session auth + form login (Spring Security) | Common | Gov/enterprise often also need SSO (OIDC/SAML/LDAP/AD). |
| SQL via JDBC/JPA (SQLite now) | Common pattern | Enterprise/gov often prefer PostgreSQL/SQL Server/Oracle. |
| PDF/CSV-style exports/downloads | Common | Useful for reporting/compliance workflows. |
| React SPA + backend | Common | Standard deployment model. |

**View:** the core protocol choices are the “common 90%” base. Main enterprise/gov gaps are usually **SSO/LDAP**, stronger audit/compliance controls, and deployment-grade DB/ops.

## 4) Plugin direction (good idea)

Keep a stable domain core and add protocol/integration adapters:

- **Auth provider plugin:** local now → OIDC / SAML / LDAP-AD later.
- **Import/export plugin:** CSV/PDF now → SFTP / XML / SOAP / gov-specific formats.
- **Webhook/notification plugin:** booking/payment events to external systems.
- **Report output plugin:** PDF/CSV now → additional compliance formats.

This fits KISS: do not rewrite the core; add adapters.

## 5) Can we swap in Protobuf (or others) easily?

### Short answer
**Moderately easy to add alongside; not a trivial full swap for this app.**

### Why
- Current frontend and API are built around **JSON over HTTP**.
- Protobuf is a serialization format; **gRPC** is the common RPC transport that uses Protobuf.
- Browser SPAs do not call gRPC natively the same way as backend clients (usually need **gRPC-web** or a JSON/REST gateway).

### Effort by option
| Option | Difficulty | Notes |
|---|---|---|
| Add **Protobuf/gRPC for internal service-to-service** APIs | Medium | Best if backend-to-backend integrations appear. Keep existing REST for UI. |
| Add **REST endpoints that also return Protobuf** | Medium | Possible, but browser/UI and tooling must support it. |
| **Replace JSON REST entirely with gRPC** | Hard | Requires frontend transport changes (gRPC-web) + API redesign + infra changes. |
| Add **SOAP/XML adapter** for gov/legacy integration | Medium | Usually add as an adapter layer, not a core rewrite. |
| Add **SFTP/CSV/XML scheduled export** | Easy–Medium | Good KISS enterprise/gov integration path. |

### Practical recommendation
- Keep **JSON REST** as the primary UI/API contract.
- Design services so transport is thin (controller/adapter layer).
- Add **Protobuf/gRPC only where it gives value** (internal integrations/high-volume service calls).
- For gov/enterprise, prioritize **OIDC/SAML/LDAP + audit + secure deployment** before transport rewrites.

## 6) Bottom line

The app already uses the common enterprise web/protocol foundation (HTTP/JSON/SQL/sessions). The best next step is **adapter/plugin points for identity and integrations**, not replacing JSON REST with Protobuf.