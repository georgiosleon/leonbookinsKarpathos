# Install / Update / Rollback Checklist (Field Operations)

> **Scope:** Operational checklist for Leon Bookings installations (SME customers, offline-first, local SQLite).  
> **Use:** Before first install, every update, and any rollback. Keep a copy per customer/install in your support tracker.  
> **Not legal/compliance advice.** Adapt to your support policy and customer environment.

## 0. Identify the install

- [ ] Customer / site name:
- [ ] Install ID (from License screen / support bundle):
- [ ] Deployment type: `desktop` / `docker` / `standalone JAR`
- [ ] OS / architecture:
- [ ] Current app version and build ID (`/api/v1/app-info` or support bundle):
- [ ] Current DB schema version (support bundle / Flyway):
- [ ] DB location (`bookings.db` path or Docker volume):
- [ ] License state (activated / not activated):

## 1. First install

- [ ] Confirm supported OS/package for this customer. Use current+previous supported release only.
- [ ] Install package/JAR and required runtime prerequisites per release docs.
- [ ] Set strong seed/admin credentials (>=12 chars). Do not reuse default dev passwords.
- [ ] For `prod`/Docker/packaged deployments, set required `APP_LICENSE_PUBLIC_KEY` and keep private signing key outside customer environment.
- [ ] Start app on loopback first (`127.0.0.1`) unless LAN access is explicitly required and firewall-restricted.
- [ ] Confirm login works for ADMIN.
- [ ] Capture Installation ID from License activation screen.
- [ ] Issue signed license key through controlled ops process; activate as ADMIN; confirm license status is ACTIVE.
- [ ] Create first encrypted backup outside app folder; store passphrase separately.
- [ ] Record version/build ID, install ID, DB path/volume, backup location, and support contact in tracker.

## 2. Pre-update (every release)

- [ ] Read release notes and [`RELEASE_CHECKLIST.md`](RELEASE_CHECKLIST.md); confirm this release supports the customer's current schema/install.
- [ ] Confirm target artifact matches customer OS/arch and deployment type.
- [ ] Notify customer of maintenance window; ask them to stop using the app.
- [ ] **Stop the application/process/container.**
- [ ] Create **encrypted backup** outside app/install folder:
  ```sh
  java -jar <new-or-current>.jar db backup --database <bookings.db> --output <backup>.sqlite3.enc --encrypt
  ```
- [ ] Verify backup file exists and passphrase is stored separately (no recovery if lost).
- [ ] Optionally copy DB file as additional offline copy after app is fully stopped.
- [ ] Confirm enough disk space and write permissions for DB, logs, and backup.

## 3. Update

- [ ] Keep the same DB path/volume. Do **not** point a fresh install at the wrong folder.
- [ ] Replace app package/JAR/image per deployment type.
- [ ] Start app. Allow Flyway migrations to complete on startup.
- [ ] If startup fails, capture logs/support bundle before retrying; do not repeatedly overwrite backups.

## 4. Post-update smoke test

- [ ] App starts and login page loads.
- [ ] ADMIN login succeeds.
- [ ] License status is correct (ACTIVE/expected state).
- [ ] Bookings list loads; spot-check recent records.
- [ ] Resources/rooms-cars list loads.
- [ ] Create/edit/delete booking smoke test (if permitted by role/policy).
- [ ] Report/export smoke test (HTML/PDF/CSV as applicable).
- [ ] Support bundle/app-info shows expected version, build ID, deployment type, schema version.
- [ ] Create a fresh encrypted post-upgrade backup.
- [ ] Update customer tracker with new version/build ID, date, operator, and result.

## 5. Rollback

Use rollback when update fails or smoke test reveals unacceptable regression.

- [ ] **Stop the application.**
- [ ] Preserve failed-update logs/support bundle and note exact version/build ID.
- [ ] Restore known-good encrypted backup (or pre-upgrade backup) to the DB path:
  ```sh
  java -jar <app>.jar db restore --database <bookings.db> --input <backup>.sqlite3.enc
  ```
- [ ] Reinstall/start the **previous known-good app version**. There is **no DB downgrade path**.
- [ ] Run smoke test: login, license, bookings/resources, report.
- [ ] Record incident, cause, restored version, and data-loss window (if any).
- [ ] Do not retry upgrade until root cause is understood and fix is validated on a staging copy.

## 6. Field cautions

- **SQLite single file:** never open the same live DB from multiple PCs/network share.
- **Backups contain PII:** encrypt, store securely, share only through approved channel, review before sending.
- **No auto-update:** customers may drift versions; track versions centrally.
- **LAN/HTTP:** default loopback is safest. If LAN is enabled, restrict firewall to trusted devices; use trusted HTTPS reverse proxy for remote access.
- **Unsigned packages:** Windows SmartScreen/macOS Gatekeeper warnings are possible for unsigned builds; use trusted distribution channel.
- **Schema support:** only V1-baselined/current schemas supported. Pre-V1 DBs require out-of-support migration/export-import path.