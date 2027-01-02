# Guia de instalação

## Início rápido
### Build
```bash
mvn clean package
```
### Executar
```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Open: <http://localhost:8080>

## Base de dados
- Default: `jdbc:sqlite:bookings.db`
- Override: `APP_DB_URL`

## Segurança
- Set strong `APP_ADMIN_PASSWORD`, `APP_OPERATOR_PASSWORD`, `APP_GUEST_PASSWORD` in prod.
- Set `SESSION_COOKIE_SECURE=true` behind HTTPS.

## Notas
- Para detalhes completos, veja a versão em inglês.
