# Guide d’installation

## Démarrage rapide
### Build
```bash
mvn clean package
```
### Exécution
```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Open: <http://localhost:8080>

## Base de données
- Default: `jdbc:sqlite:bookings.db`
- Override: `APP_DB_URL`

## Sécurité
- Set strong `APP_ADMIN_PASSWORD`, `APP_OPERATOR_PASSWORD`, `APP_GUEST_PASSWORD` in prod.
- Set `SESSION_COOKIE_SECURE=true` behind HTTPS.

## Notes
- Pour les détails complets, voir la version anglaise.
