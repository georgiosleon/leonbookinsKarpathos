# Guida installazione

## Avvio rapido
### Build
```bash
mvn clean package
```
### Esecuzione
```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Open: <http://localhost:8080>

## Database
- Default: `jdbc:sqlite:bookings.db`
- Override: `APP_DB_URL`

## Sicurezza
- Set strong `APP_ADMIN_PASSWORD`, `APP_OPERATOR_PASSWORD`, `APP_GUEST_PASSWORD` in prod.
- Set `SESSION_COOKIE_SECURE=true` behind HTTPS.

## Note
- Per i dettagli completi, vedere la versione inglese.
