# Installationsguide

## Snabbstart
### Bygg
```bash
mvn clean package
```
### Kör
```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Open: <http://localhost:8080>

## Databas
- Default: `jdbc:sqlite:bookings.db`
- Override: `APP_DB_URL`

## Säkerhet
- Set strong `APP_ADMIN_PASSWORD`, `APP_OPERATOR_PASSWORD`, `APP_GUEST_PASSWORD` in prod.
- Set `SESSION_COOKIE_SECURE=true` behind HTTPS.

## Noteringar
- För fullständiga detaljer, se den engelska versionen.
