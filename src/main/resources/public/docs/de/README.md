# AssetFlow (Karpathos Buchungen)

**Einfache Buchungen. Klares Geld. Sichere Entscheidungen.**

AssetFlow ist eine praktische Buchungs- und Geldverwaltungs-App für kleine Vermietungen von **Zimmern, Booten und Fahrrädern**.

## Schnellstart
### Build
```bash
mvn clean package
```
### Start
```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Öffnen: <http://localhost:8080>

## Highlights
- Ein System für Zimmer, Boote, Fahrräder
- Dashboard/Kalender, An-/Abreisen
- Ein Finanzbuch: Zahlungen, Kosten, Durchlaufposten, Ausgaben
- Berichte: Buchungen, Gewinn, Cashflow-Prognose, gesetzliche Zimmerberichte
- Erwartete Eingänge + überfällig

## Formeln
```text
erhalten = Σ Zahlungen
Saldo = brutto - erhalten
Netto vor Steuer = brutto - Durchlauf - Kosten - Ausgaben
```

Vollständige Details siehe englische Dokumente.
