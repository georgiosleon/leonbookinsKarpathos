# AssetFlow (Rezerwacje Karpathos)

**Proste rezerwacje. Jasne pieniądze. Pewne decyzje.**

AssetFlow to praktyczna aplikacja do rezerwacji i finansów dla małych firm wynajmujących **pokoje, łodzie i rowery**.

## Szybki start
```bash
mvn clean package
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Otwórz: <http://localhost:8080>

## Najważniejsze
- Jeden system dla pokoi, łodzi i rowerów
- Dashboard/kalendarz, przyjazdy/wyjazdy
- Jeden rejestr finansowy: płatności, koszty, opłaty przechodnie, wydatki
- Raporty: rezerwacje, zysk, prognoza wpływów, raporty prawne (pokoje)

## Wzory
```text
otrzymane = Σ płatności
saldo = brutto - otrzymane
netto przed podatkiem = brutto - przechodnie - koszty - wydatki
```
