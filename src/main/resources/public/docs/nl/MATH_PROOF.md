# MATH_PROOF.md — AssetFlow Wiskunde (Bewijs & voorbeelden)

Dit document legt de geldberekeningen van AssetFlow uit en geeft concrete voorbeelden.

## 1. Geldmodel (bron van waarheid)
Alles is gebaseerd op één grootboek: `financial_lines`.

| Type | Betekenis | Richting | Effect |
|---|---|---:|---|
| `PAYMENT` | Ontvangen betaling | ↑ In | ontvangen, saldo |
| `COST` | Boekingskost | ↓ Uit | kosten/winst |
| `PASSTHROUGH` | Geïnd maar geen eigenaarinkomen | • Neutraal | doorgeven/winst |
| `EXPENSE` | Operationele uitgave eigenaar | ↓ Uit | uitgaven/winst |

## 2. Formules
```text
receivedTotal     = Σ(PAYMENT)
costsTotal        = Σ(COST)
passThroughTotal  = Σ(PASSTHROUGH)
ownerExpenses     = Σ(EXPENSE)
balance           = grossTotal - receivedTotal
netBeforeOwnerTax = grossTotal - passThroughTotal - costsTotal - ownerExpenses
```

## 3. Invarianten
1. `grossTotal = receivedTotal + balance`
2. Doorgeven is geen eigenaarinkomen.
3. Geen dubbele telling.
4. Deterministische berekening.
5. Prognose gebruikt alleen open saldi (Active/Paid, balance > 0).

## 4. Bewijs
`B = G - P` => `G = P + B`. Netto: `N = G - PT - C - E`.

## 5. Voorbeelden
1. Geen betaling: bruto 500 => saldo 500.
2. Deelbetaling: 500-200 => saldo 300.
3. Meerdere: 200+100+200 => saldo 0.
4. Achterstallig: vervaldatum 2027-01-01, vandaag 2027-01-02 => achterstallig.
5. Fallback aankomst: geen vervaldatum => gebruik aankomst.
6. Horizonnen: 200(05/01)+300(10/01)+150(20/01) => 1W=200,2W=500,1M=650.
7. Kosten: 500-40 => 460.
8. Doorgeven: 510-10 => 500.
9. Volledige winst: 1000-30-70-50 => 850 (saldo 200).
10. Meerdere assets: 415+165=580.
11. Geannuleerd: uitgesloten.
12. Gesloten: blokkeert beschikbaarheid, niet bookable.

## 6. Mapping
| Functie | Wiskunde |
|---|---|
| Saldo | `gross - ΣPAYMENT` |
| Winst | `gross - pass-throughs - costs - owner expenses` |
| Prognose | open saldi Active/Paid, vervaldatum of aankomst |
| Achterstallig | `expectedDate < today` en `balance > 0` |

## 7. Snelle controle
Som PAYMENT/COST/PASSTHROUGH/EXPENSE en pas formules toe.
