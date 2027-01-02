# AssetFlow (Karpathos Boekingen) — Business- & use-casegids

> **Samenvatting (presentatieklaar):** AssetFlow is een eenvoudig, betrouwbaar bedrijfs- en geldsysteem voor kleine verhuurbedrijven die **kamers, boten en fietsen** op één plek beheren. Het registreert boekingen, betalingen, kosten, doorgeefposten en uitgaven, en zet die om in duidelijke rapporten die de eigenaar kan vertrouwen: *wat erin kwam, wat eruit ging, wat nog openstaat en welk geld wordt verwacht.*

## 1. Wat het product is
**AssetFlow** helpt een klein bedrijf de dagelijkse werking te doen en geld te begrijpen zonder spreadsheets.

| Wat je beheert | Voorbeelden |
|---|---|
| Assets | Kamers/appartementen, boten, fietsen |
| Boekingen | Klantboekingen met datums, prijs, status |
| Financiële regels | Betalingen (in), kosten (uit), doorgeven (neutraal), uitgaven (uit) |
| Rapporten | Boekingssamenvatting, winst, kasvoorspelling, wettelijke kamer­rapporten (GR) |

## 2. Doelen
- Geen boekingen verliezen (dashboard + kalender)
- Weten wie moet betalen (bruto/ontvangen/saldo)
- Weten wat binnenkomt (kasvoorspelling 1W/2W/3W/1M/2M/3M/6M/Alles/Aangepast)
- Echte winst kennen (inkomsten/kosten/doorgeven scheiden)
- Compliance voor GR-kamers (STR/toeristenbelasting/housekeeping)

## 3. Belangrijke scenario's
### A — Klant boekt en betaalt later
Asset maken → boeking maken → betalingen registreren → saldo automatisch → kasvoorspelling toont verwachting.
### B — Dagelijkse operatie
Dashboard → aankomsten/vertrekken/verblijven/openstaand → housekeeping → boeking openen.
### C — Hoeveel geld komt erin?
Rapporten → Kasvoorspelling → horizon kiezen → verwacht/achterstallig bekijken → PDF export.
### D — Hebben we geld verdiend?
Rapporten → Winst → periode/assettype → bruto, kosten, doorgeven, uitgaven, netto vóór belasting.

## 4. Waarde
| Probleem | Zonder systeem | Met AssetFlow |
|---|---|---|
| Verspreide info | papier/spreadsheets | één boekingsdossier |
| Vergeten betalingen | handmatige controle | saldo + achterstallig |
| Cashflow-onzekerheid | schatting | instroomvoorspelling |
| Winstverwarring | doorgeven gemengd | duidelijke scheiding |

## 5. Rapporten en symbolen
- `↑` groen = instroom (of verwacht)
- `↓` rood = uitstroom
- `•` grijs = doorgeven/neutraal

## 6. Voorbeeld
- Bruto €500,00; betaling €200,00; kosten €25,00; doorgeven €10,00
- Ontvangen = €200,00; Saldo = €300,00 ↑; Netto vóór belasting = €465,00

Kasvoorspelling (vandaag 2027-01-02): €300 (2027-01-10) + €150 (aankomst 2027-01-20) => 1W=0, 2W=300, 1M=450.

## 7. Grenzen
- SQLite geschikt voor eenvoudige/single-node gebruik.
- Schema via Hibernate `ddl-auto=update` (nog geen Flyway).
- Prognose hangt af van vervaldatums; zonder vervaldatum wordt aankomst gebruikt (schatting).
