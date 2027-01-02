# Installationsanleitung

## Schnellstart
### Build
```bash
mvn clean package
```
### Start
```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Open: <http://localhost:8080>

## Datenbank
- Default: `jdbc:sqlite:bookings.db`
- Override: `APP_DB_URL`

## Sicherheit
- Set strong `APP_ADMIN_PASSWORD`, `APP_OPERATOR_PASSWORD`, `APP_GUEST_PASSWORD` in prod.
- Set `SESSION_COOKIE_SECURE=true` behind HTTPS.

## Hinweise
- Vollständige Details siehe englische Version.
