# AssetFlow (Rezervace Karpathos) — Obchodní průvodce a případy použití

> **Shrnutí (připraveno k prezentaci):** AssetFlow je jednoduchý a spolehlivý provozní a finanční systém pro malé půjčovny, které spravují **pokoje, lodě a kola** na jednom místě. Zaznamenává rezervace, platby, náklady, průchozí položky a výdaje a převádí je do jasných reportů: *co přišlo, co odešlo, co se dluží a jaké peníze se očekávají.*

## 1. Co to je
| Co spravujete | Příklady |
|---|---|
| Aktiva | Pokoje/apartmány, lodě, kola |
| Rezervace | Rezervace s daty, cenou, stavem |
| Finanční řádky | Platby (příjem), náklady (výdaj), průchozí (neutrální), výdaje (výdaj) |
| Reporty | Rezervace, zisk, prognóza příjmů, zákonné reporty pokojů (GR) |

## 2. Cíle
- Neztratit rezervace (dashboard + kalendář)
- Vědět kdo dluží (hrubé/přijato/zůstatek)
- Vědět co přijde (prognóza 1T/2T/3T/1M/2M/3M/6M/Vše/Vlastní)
- Znát skutečný zisk (oddělit příjmy/náklady/průchozí)
- Soulad pro pokoje GR (STR/pobytová taxa/housekeeping)

## 3. Scénáře
- **A:** Rezervace a platba později → automatický zůstatek → prognóza příjmů.
- **B:** Denní provoz → příjezdy/odjezdy/pobyty/čekající → housekeeping.
- **C:** Kolik přijde? → Reporty/Prognóza → horizont → PDF.
- **D:** Vydělali jsme? → Reporty/Zisk → hrubé, náklady, průchozí, výdaje, čisté.

## 4. Hodnota
| Problém | Bez systému | S AssetFlow |
|---|---|---|
| Roztříštěné informace | papír/tabulky | jedna karta rezervace |
| Zapomenuté platby | ručně | zůstatek + po splatnosti |
| Nejistota cashflow | odhad | prognóza příjmů |
| Zmatek v zisku | průchozí smíchané | jasné oddělení |

## 5. Symboly
- `↑` zelená = příjem (nebo očekávaný)
- `↓` červená = výdaj
- `•` šedá = průchozí/neutrální

## 6. Příklad
Hrubé 500,00 €; platba 200,00 €; náklad 25,00 €; průchozí 10,00 €.
Přijato=200,00 €, zůstatek=300,00 € ↑, čisté před daní=465,00 €.
Prognóza (dnes 2027-01-02): 300 € (2027-01-10) + 150 € (2027-01-20) => 1T=0, 2T=300, 1M=450.

## 7. Limity
SQLite pro jednoduché použití; schema přes Hibernate `ddl-auto=update` (bez Flyway); prognóza závisí na splatnostech (bez splatnosti = příjezd).
