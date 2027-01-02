# Οδηγός Εγκατάστασης

## Γρήγορη εκκίνηση
### Κατασκευή
```bash
mvn clean package
```
### Εκτέλεση
```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Open: <http://localhost:8080>

## Βάση δεδομένων
- Default: `jdbc:sqlite:bookings.db`
- Override: `APP_DB_URL`

## Ασφάλεια
- Set strong `APP_ADMIN_PASSWORD`, `APP_OPERATOR_PASSWORD`, `APP_GUEST_PASSWORD` in prod.
- Set `SESSION_COOKIE_SECURE=true` behind HTTPS.

## Σημειώσεις
- Για πλήρεις λεπτομέρειες δείτε την αγγλική έκδοση.
