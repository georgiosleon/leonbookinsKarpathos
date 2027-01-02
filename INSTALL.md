# INSTALL.md — AssetFlow (Karpathos Bookings)

**Document type:** Operator setup guide  
**Tone:** practical, command-first  
**Use this for:** installing, running, configuring, and troubleshooting the app.

Full installation and run guide (local/dev and basic production setup).

---

## 1. What this app is

- **Backend:** Java 25 + Spring Boot 4.1.2 (Maven)
- **Frontend:** React 19 + Vite (built by Maven/frontend plugin)
- **Database:** SQLite file (`bookings.db` by default)
- **Runtime:** single runnable JAR (embedded Tomcat)
- **Default URL:** `http://localhost:8080`

---

## 2. Prerequisites

### Required (to build from source)
- **Java JDK 25** (project property `java.version=25`)
- **Maven 3.9+** (or use your system Maven)
- Internet access on first build (Maven deps; frontend plugin may download Node/npm)

### Optional (for frontend-only dev)
- Node.js + npm (Vite dev server) — optional because Maven build can build frontend

### OS
- Linux / macOS / Windows (commands below show Linux/macOS bash; Windows PowerShell equivalents noted)

---

## 3. Quick start (local)

### 3.1 Build

```bash
mvn clean package
```

This compiles backend, builds frontend, and produces:

```text
target/leonbookinsKarpathos-2.0.2.jar
```

### 3.2 Run

```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```

Open:

```text
http://localhost:8080
```

---

## 4. Default login users (local/dev seed)

On startup, missing default users are created automatically (idempotent; existing users are not overwritten).

| Role | Username (default) | Default password (dev) | Env var to override username | Env var to override password |
|---|---|---|---|---|
| ADMIN | `admin` | `1qaz2wsx3edc` | `APP_ADMIN_USERNAME` | `APP_ADMIN_PASSWORD` |
| OPERATOR | `user` | `1qaz2wsx3edc` | `APP_OPERATOR_USERNAME` | `APP_OPERATOR_PASSWORD` |
| GUEST | `guest` | `1qaz2wsx3edc` | `APP_GUEST_USERNAME` | `APP_GUEST_PASSWORD` |

**Important security notes:**
- In **dev**, using the built-in default password logs a warning.
- In **prod**, startup fails if a built-in default seed password is used. Set strong `APP_*_PASSWORD` values.
- Passwords must be at least 12 characters.

---

## 5. Configuration (environment / properties)

### Core

| Setting | Default | Purpose |
|---|---|---|
| `server.port` | `8080` | HTTP port |
| `APP_DB_URL` | `jdbc:sqlite:bookings.db` | SQLite DB file/location |
| `spring.profiles.active` | `dev` | Spring profile (`dev` / `prod`) |
| `app.seed-demo-data` | `true` | Auto-seed demo data when DB is empty |
| `SESSION_COOKIE_SECURE` | `false` | Set `true` behind HTTPS |
| `SESSION_TIMEOUT` | `30m` | Session timeout |
| `SERVER_ADDRESS` (prod) | `127.0.0.1` | Bind address in prod profile |

### Example (Linux/macOS)

```bash
export APP_DB_URL='jdbc:sqlite:/var/lib/assetflow/bookings.db'
export APP_ADMIN_PASSWORD='change-this-strong-password'
export APP_OPERATOR_PASSWORD='change-this-strong-password'
export APP_GUEST_PASSWORD='change-this-strong-password'
export SESSION_COOKIE_SECURE='true'
java -jar target/leonbookinsKarpathos-2.0.2.jar --spring.profiles.active=prod
```

### Example (Windows PowerShell)

```powershell
$env:APP_DB_URL='jdbc:sqlite:C:\assetflow\bookings.db'
$env:APP_ADMIN_PASSWORD='change-this-strong-password'
$env:SESSION_COOKIE_SECURE='true'
java -jar target/leonbookinsKarpathos-2.0.2.jar --spring.profiles.active=prod
```

---

## 6. Database (SQLite)

- Default DB file: `bookings.db` (project working directory)
- Configure with: `APP_DB_URL=jdbc:sqlite:/path/to/bookings.db`
- Schema is managed by Hibernate (`ddl-auto=update`)
- No Flyway/Liquibase migrations yet
- Foreign key pragma is enabled (`PRAGMA foreign_keys=ON`)

### Reset local DB (dev only)

Stop the app, then delete the DB file and restart:

```bash
rm -f bookings.db
java -jar target/leonbookinsKarpathos-2.0.2.jar
```

On startup (with `app.seed-demo-data=true`) demo data will be seeded if DB is empty.

---

## 7. Demo data

See **`DEMO_DATA.md`** for:
- built-in auto-seeded demo data
- what records are created
- how to reseed
- manual SQL/Python seed notes

---

## 8. Build details

### Full build (backend + frontend)

```bash
mvn clean package
```

### Faster backend-only compile (no tests)

```bash
mvn -q -DskipTests compile
```

### Run tests

```bash
mvn test
```

Frontend tests:

```bash
cd frontend
npm test
npm run check:translations
```

> Note: On this project, Node may be downloaded by Maven frontend plugin under `target/node/`.

---

## 9. Run modes

### Production-like local run

```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar --spring.profiles.active=prod
```

Prod profile defaults (see `application-prod.properties`):
- binds `127.0.0.1`
- hides stack traces
- actuator exposure limited (`health,info`)

### Run on a custom port

```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar --server.port=8081
```

### Run with a custom DB

```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar --APP_DB_URL=jdbc:sqlite:/tmp/bookings-test.db
```

---

## 10. Reverse proxy / HTTPS (recommended for real deployment)

The app serves plain HTTP. For real deployments:
1. Run app behind Nginx/Caddy/Traefik (HTTPS).
2. Set `SESSION_COOKIE_SECURE=true`.
3. Keep app bound to localhost/private network.
4. Set strong `APP_*_PASSWORD` env vars.

---

## 11. Logs & diagnostics

- Console logs: stdout
- Audit log file: `logs/audit.log` (rolling)
- Actuator (ADMIN-protected): `/actuator/health`, `/actuator/info`

---

## 12. Docs

- `business.md` — business/use-case/sales guide
- `tech-doc.md` — technical architecture/math/setup
- `kids-guide.md` — simple teaching version
- `DEMO_DATA.md` — demo/seed data
- `TECH_STACK_PROTOCOLS.md` — protocols and swap-out notes

Maven copies `tech-doc.md` to `target/classes/static/docs/tech-doc.md` during build (`process-resources`).

---

## 13. Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `Port 8080 already in use` | Another process running | Use `--server.port=8081` or stop old process |
| Login fails | Wrong credentials / users changed | Use configured `APP_*` credentials; check DB users |
| App exits in prod at startup | Default seed password used | Set strong `APP_ADMIN_PASSWORD`, `APP_OPERATOR_PASSWORD`, `APP_GUEST_PASSWORD` |
| DB schema mismatch errors | Old DB with incompatible schema | For dev, delete/recreate DB; for prod plan migration |
| Frontend not updated | Running old jar | Rebuild (`mvn clean package`) and restart jar |
| `npm` not found | Node not on PATH | Use Maven build (downloads node) or set PATH to `target/node/node` |
| Reports show no data | No bookings in selected period/type | Check date range, asset type filter, and demo seed |

---

## 14. Minimal production checklist

- [ ] Set strong `APP_*_PASSWORD` values
- [ ] Set `spring.profiles.active=prod`
- [ ] Set `SESSION_COOKIE_SECURE=true` (HTTPS)
- [ ] Put behind HTTPS reverse proxy
- [ ] Store `bookings.db` on persistent disk + backups
- [ ] Monitor logs/audit and health endpoint
- [ ] Plan Flyway migration before schema stabilization in production
