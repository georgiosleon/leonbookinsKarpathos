# AssetFlow (Karpathos Buchungen) — Business- & Anwendungsleitfaden

> **Kurzfassung (präsentationsbereit):** AssetFlow ist ein einfaches, zuverlässiges Betriebs- und Geldsystem für kleine Vermietungsunternehmen, die **Zimmer, Boote und Fahrräder** an einem Ort verwalten. Es erfasst Buchungen, Zahlungen, Kosten, Durchlaufposten und Ausgaben und macht daraus klare Berichte, denen der Inhaber vertrauen kann: *was reinkam, was rausging, was offen ist und welches Geld erwartet wird.*

---

## 1. Was das Produkt ist

**AssetFlow** hilft einem kleinen Betrieb im Alltag und macht Geldflüsse ohne Tabellen verständlich.

| Was Sie verwalten | Beispiele |
|---|---|
| Assets | Zimmer/Apartments, Boote, Fahrräder |
| Buchungen | Kundenbuchungen mit Daten, Preis, Status |
| Finanzzeilen | Zahlungen (rein), Kosten (raus), Durchlauf (neutral), Ausgaben (raus) |
| Berichte | Buchungsübersicht, Gewinn, Cashflow-Prognose, gesetzliche Zimmerberichte (GR) |

**KISS-Prinzip:** ein System, ein Buchungsablauf, ein Finanzbuch, klare Berichte.

---

## 2. Ziele

| Ziel | Nutzen | Funktion |
|---|---|---|
| Keine Buchungen verlieren | Wer kommt/geht | Dashboard + Kalender |
| Wissen, wer schuldet | Brutto/erhalten/Saldo | Buchungsfinanzen + „Aufmerksamkeit nötig“ |
| Wissen, was reinkommt | Prognose offener Salden | Cash-Prognose (1W/2W/3W/1M/2M/3M/6M/Alle/Benutzerdefiniert) |
| Echten Gewinn kennen | Einnahmen/Kosten/Durchlauf trennen | Gewinnbericht |
| Compliance (GR-Zimmer) | Gesetzliche/operative Berichte | STR / Aufenthaltssteuer / Housekeeping |

---

## 3. Stakeholder

| Rolle | Bedarf | Hauptbildschirme |
|---|---|---|
| Inhaber | Gewinn, Eingänge, Überfälliges | Dashboard, Berichte |
| Manager/Operator | Tagesbetrieb | Dashboard, Buchungen, Kalender |
| Buchhaltung | Genaue Summen, Exporte | Berichte, Ausgaben, PDF |

---

## 4. Wichtige Szenarien

### Szenario A — „Kunde bucht und zahlt später“
1. Asset anlegen (Zimmer/Boot/Fahrrad).
2. Buchung anlegen (Kunde, Daten, Bruttosumme, Fälligkeit).
3. Zahlungen erfassen, wenn sie eintreffen.
4. System berechnet Saldo automatisch.
5. Cash-Prognose zeigt erwartete Zahlungstermine.

### Szenario B — „Tagesbetrieb“
1. Dashboard öffnen.
2. Anreisen/Abreisen/Aufenthalte/Ausstehendes prüfen.
3. Housekeeping aktualisieren.
4. Buchung für Zahlung/Details öffnen.

### Szenario C — „Wie viel Geld kommt rein?“
1. Berichte → Cash-Prognose.
2. Zeitraum wählen (1W/2W/3W/1M/2M/3M/6M/Alle/Benutzerdefiniert).
3. Erwartete Eingänge, Überfälliges, Liste prüfen.
4. Als PDF exportieren.

### Szenario D — „Haben wir Geld verdient?“
1. Berichte → Gewinn.
2. Zeitraum/Asset-Typ wählen.
3. Brutto, Kosten, Durchlauf, Ausgaben, Netto vor Steuer prüfen.

---

## 5. Nutzen

| Problem | Ohne System | Mit AssetFlow |
|---|---|---|
| Verstreute Infos | Zettel/Tabellen | eine Buchungsakte |
| Vergessene Zahlungen | manuelle Prüfung | Saldo + Überfällig |
| Cashflow-Unsicherheit | Schätzung | Eingangsprognose |
| Gewinnverwirrung | Durchlauf im Umsatz | klare Trennung |
| Mehrere Vermietungstypen | verschiedene Tools | ein System |

---

## 6. Berichte

| Bericht | Frage | Geldbedeutung |
|---|---|---|
| Buchungen | Was wurde gebucht? | Brutto/erhalten/Saldo |
| Cash-Prognose | Welches Geld wird erwartet? | offene Salden |
| Gewinn | Was haben wir wirklich verdient? | Brutto - Durchlauf - Kosten - Ausgaben |
| Gesetzlich (Zimmer) | Was muss gemeldet werden? | gesetzliche Zimmerbeträge |

### Geldsymbole
- `↑` grün = Eingang (oder erwarteter Eingang)
- `↓` rot = Ausgang
- `•` grau = Durchlauf/neutral (kein Inhabereinkommen)

---

## 7. Beispiel (Anhang A)

### Beispiel 1 — Zimmer mit Teilzahlung
- Brutto: **500,00 €**
- Zahlung: **200,00 €**
- Kosten (Provision): **25,00 €**
- Durchlauf (Aufenthaltssteuer): **10,00 €** (neutral)

**Rechnung:**
- Erhalten = 200,00 €
- Saldo (erwartet) = 500,00 € − 200,00 € = **300,00 €** ↑
- Netto vor Steuer = 500,00 € − 10,00 € − 25,00 € − 0,00 € = **465,00 €**

### Beispiel 2 — Cash-Prognose
Heute = 2027-01-02. Saldo 300 € fällig 2027-01-10, weiterer 150 € (keine Fälligkeit, Anreise 2027-01-20).

- 1W (bis 2027-01-09): 0 €
- 2W (bis 2027-01-16): 300 €
- 1M (bis 2027-02-02): 450 €

---

## 8. Grenzen (ehrlich)
- SQLite ist für einfache/Single-Node-Nutzung geeignet.
- Schema wird per Hibernate `ddl-auto=update` verwaltet (noch kein Flyway).
- Die Prognose hängt von der Qualität der Fälligkeiten ab; fehlt sie, wird die Anreise genutzt (Schätzung).
