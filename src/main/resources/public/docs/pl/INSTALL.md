# Instrukcja instalacji

## Szybki start
### Budowanie
```bash
mvn clean package
```
### Uruchomienie
```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Open: <http://localhost:8080>

## Baza danych
- Default: `jdbc:sqlite:bookings.db`
- Override: `APP_DB_URL`

## Bezpieczeństwo
- Set strong `APP_ADMIN_PASSWORD`, `APP_OPERATOR_PASSWORD`, `APP_GUEST_PASSWORD` in prod.
- Set `SESSION_COOKIE_SECURE=true` behind HTTPS.

## Uwagi
- Pełne szczegóły w wersji angielskiej.
