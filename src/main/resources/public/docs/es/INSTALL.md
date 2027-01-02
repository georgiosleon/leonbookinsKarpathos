# Guía de instalación

## Inicio rápido
### Compilar
```bash
mvn clean package
```
### Ejecutar
```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Open: <http://localhost:8080>

## Base de datos
- Default: `jdbc:sqlite:bookings.db`
- Override: `APP_DB_URL`

## Seguridad
- Set strong `APP_ADMIN_PASSWORD`, `APP_OPERATOR_PASSWORD`, `APP_GUEST_PASSWORD` in prod.
- Set `SESSION_COOKIE_SECURE=true` behind HTTPS.

## Notas
- Para detalles completos, ver la versión en inglés.
