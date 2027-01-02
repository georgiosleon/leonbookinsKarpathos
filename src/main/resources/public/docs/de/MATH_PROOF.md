# MATH_PROOF.md — AssetFlow Mathematik (Beweis & Beispiele)

Dieses Dokument erklärt die Geldberechnungen von AssetFlow, warum sie konsistent sind, und zeigt konkrete Beispiele.

## 1. Geldmodell (Quelle der Wahrheit)
Alles Geld basiert auf einem Hauptbuch: `financial_lines`.

| Zeilentyp | Bedeutung | Richtung | Wirkung |
|---|---|---:|---|
| `PAYMENT` | Erhaltene Zahlung | ↑ Eingang | erhalten, Saldo |
| `COST` | Buchungsbezogene Kosten (Provision/Reinigung...) | ↓ Ausgang | Kosten/Gewinn |
| `PASSTHROUGH` | Eingenommen, aber kein Inhabereinkommen | • Neutral | Durchlauf/Gewinn |
| `EXPENSE` | Betriebliche Ausgabe des Inhabers | ↓ Ausgang | Ausgaben/Gewinn |

## 2. Kernformeln
```text
receivedTotal     = Σ(PAYMENT)
costsTotal        = Σ(COST)
passThroughTotal  = Σ(PASSTHROUGH)
ownerExpenses     = Σ(EXPENSE)

balance           = grossTotal - receivedTotal
netBeforeOwnerTax = grossTotal - passThroughTotal - costsTotal - ownerExpenses
```

## 3. Invarianten (immer wahr)
1. **Saldo-Identität:** `grossTotal = receivedTotal + balance`
2. **Durchlauf ist kein Inhabereinkommen.**
3. **Keine Doppelzählung pro Typ.**
4. **Deterministische Berechnung:** gleiche Daten => gleiche Ergebnisse.
5. **Cash-Prognose nutzt nur offene Salden (Active/Paid, balance > 0).**

## 4. Beweis
Sei `G=grossTotal`, `P=receivedTotal`, `B=balance`. Der Code berechnet `B = G - P`, also `G = P + B`. Jeder Euro ist entweder erhalten (`P`) oder erwartet (`B`).
Netto: `N = G - PT - C - E` (PT Durchlauf, C Kosten, E Ausgaben).

## 5. Beispiele
1. **Keine Zahlung:** Brutto 500 => erhalten 0, Saldo 500.
2. **Teilzahlung:** Brutto 500, Zahlung 200 => erhalten 200, Saldo 300.
3. **Mehrere Zahlungen:** 200+100+200 => Saldo 0.
4. **Überfällig:** heute 2027-01-02, Fälligkeit 2027-01-01, Brutto 300, erhalten 100 => Saldo 200, überfällig.
5. **Fallback auf Anreise:** keine Fälligkeit, Anreise 2027-01-20, Saldo 150 => erwartetes Datum = Anreise (Schätzung).
6. **Horizonte:** A 200 (2027-01-05), B 300 (2027-01-10), C 150 (2027-01-20) => 1W=200, 2W=500, 1M=650.
7. **Buchungskosten:** Brutto 500, erhalten 500, Kosten 40 => Netto 460.
8. **Durchlauf (neutral):** Brutto 510, erhalten 510, Durchlauf 10 => Netto 500.
9. **Vollständiger Gewinn:** Brutto 1000, erhalten 800, Kosten 70, Durchlauf 30, Ausgaben 50 => Saldo 200, Netto 850.
10. **Mehrere Assets:** Netto 415+165=580; Prüfung 700-10-55-55=580.
11. **Storniert:** CANCELLED => ausgeschlossen von Prognose/buchbaren Summen.
12. **Geschlossen:** CLOSED blockiert Verfügbarkeit, aber kein buchbarer Umsatz.

## 6. Feature-Zuordnung
| Feature | Mathematik |
|---|---|
| Buchungssaldo | `gross - ΣPAYMENT` |
| Zahlungsstatus | Schwellen balance/received |
| Gewinnbericht | gross - pass-throughs - costs - owner expenses |
| Cash-Prognose | offene Active/Paid Salden, Fälligkeit oder Anreise |
| Überfällig | expectedDate < today und balance > 0 |

## 7. Schnelle Prüfung
1. Summe PAYMENT = erhalten
2. gross - erhalten = Saldo
3. Summe COST = Kosten
4. Summe PASSTHROUGH = Durchlauf
5. Netto = gross - Durchlauf - Kosten - Ausgaben
