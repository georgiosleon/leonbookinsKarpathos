# AssetFlow (Karpathos foglalások)

**Egyszerű foglalások. Tiszta pénzügyek. Biztos döntések.**

Az AssetFlow gyakorlati foglalási és pénzügyi alkalmazás kis **szoba-, hajó- és kerékpárkölcsönzőknek**.

## Gyors indítás
```bash
mvn clean package
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Megnyitás: <http://localhost:8080>

## Fő pontok
- Egy rendszer szobákhoz, hajókhoz, biciklikhez
- Irányítópult/naptár, érkezések/távozások
- Egy pénzügyi nyilvántartás: befizetések, költségek, átutaló tételek, kiadások
- Jelentések: foglalások, profit, pénzbeáramlás előrejelzés

## Képletek
```text
beérkezett = Σ befizetések
egyenleg = bruttó - beérkezett
adó előtti nettó = bruttó - átutaló - költségek - kiadások
```
