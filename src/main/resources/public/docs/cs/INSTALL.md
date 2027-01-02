# Instalační průvodce

## Rychlý start
### Build
```bash
mvn clean package
```
### Spuštění
```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Open: <http://localhost:8080>

## Databáze
- Default: `jdbc:sqlite:bookings.db`
- Override: `APP_DB_URL`

## Bezpečnost
- Set strong `APP_ADMIN_PASSWORD`, `APP_OPERATOR_PASSWORD`, `APP_GUEST_PASSWORD` in prod.
- Set `SESSION_COOKIE_SECURE=true` behind HTTPS.

## Poznámky
- Pro úplné detaily viz anglická verze.
