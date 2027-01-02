# AssetFlow (Rezervace Karpathos)

**Jednoduché rezervace. Jasné peníze. Jistá rozhodnutí.**

AssetFlow je praktická aplikace pro rezervace a finance malých půjčoven **pokojů, lodí a kol**.

## Rychlý start
```bash
mvn clean package
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Otevřít: <http://localhost:8080>

## Hlavní body
- Jeden systém pro pokoje, lodě a kola
- Dashboard/kalendář, příjezdy/odjezdy
- Jeden finanční registr: platby, náklady, průchozí položky, výdaje
- Reporty: rezervace, zisk, prognóza příjmů

## Vzorce
```text
přijato = Σ platby
zůstatek = hrubé - přijato
čisté před daní = hrubé - průchozí - náklady - výdaje
```
