# AssetFlow (Karpathos Boekingen)

**Eenvoudige boekingen. Duidelijk geld. Zekere beslissingen.**

AssetFlow is een praktische app voor boekingen en geldbeheer voor kleine verhuurbedrijven met **kamers, boten en fietsen**.

## Snel starten
```bash
mvn clean package
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Open: <http://localhost:8080>

## Belangrijkste punten
- Eén systeem voor kamers, boten en fietsen
- Dashboard/kalender, aankomsten/vertrekken
- Eén financieel register: betalingen, kosten, doorgeefposten, uitgaven
- Rapporten: boekingen, winst, kasvoorspelling

## Formules
```text
ontvangen = Σ betalingen
saldo = bruto - ontvangen
netto voor belasting = bruto - doorgeven - kosten - uitgaven
```
