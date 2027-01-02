# Telepítési útmutató

## Gyors indítás
### Build
```bash
mvn clean package
```
### Futtatás
```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Open: <http://localhost:8080>

## Adatbázis
- Default: `jdbc:sqlite:bookings.db`
- Override: `APP_DB_URL`

## Biztonság
- Set strong `APP_ADMIN_PASSWORD`, `APP_OPERATOR_PASSWORD`, `APP_GUEST_PASSWORD` in prod.
- Set `SESSION_COOKIE_SECURE=true` behind HTTPS.

## Megjegyzések
- A teljes részletekért lásd az angol verziót.
