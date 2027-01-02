# Ghid de instalare

## Start rapid
### Build
```bash
mvn clean package
```
### Rulare
```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Open: <http://localhost:8080>

## Bază de date
- Default: `jdbc:sqlite:bookings.db`
- Override: `APP_DB_URL`

## Securitate
- Set strong `APP_ADMIN_PASSWORD`, `APP_OPERATOR_PASSWORD`, `APP_GUEST_PASSWORD` in prod.
- Set `SESSION_COOKIE_SECURE=true` behind HTTPS.

## Note
- Pentru detalii complete, vezi versiunea în engleză.
