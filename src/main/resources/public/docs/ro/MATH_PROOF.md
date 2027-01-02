# MATH_PROOF.md — Matematica AssetFlow (Dovadă și exemple)

Acest document explică calculele de bani din AssetFlow și oferă exemple concrete.

## 1. Modelul banilor (sursa adevărului)
Totul se bazează pe un singur registru: `financial_lines`.

| Tip | Semnificație | Direcție | Impact |
|---|---|---:|---|
| `PAYMENT` | Plată încasată | ↑ Intrare | încasat, sold |
| `COST` | Cost rezervare | ↓ Ieșire | costuri/profit |
| `PASSTHROUGH` | Colectat dar nu venit proprietar | • Neutru | tranzit/profit |
| `EXPENSE` | Cheltuială operațională | ↓ Ieșire | cheltuieli/profit |

## 2. Formule
```text
receivedTotal     = Σ(PAYMENT)
costsTotal        = Σ(COST)
passThroughTotal  = Σ(PASSTHROUGH)
ownerExpenses     = Σ(EXPENSE)
balance           = grossTotal - receivedTotal
netBeforeOwnerTax = grossTotal - passThroughTotal - costsTotal - ownerExpenses
```

## 3. Invariante
1. `grossTotal = receivedTotal + balance`
2. Tranzitul nu este venit al proprietarului.
3. Fără dublă numărare.
4. Calcul determinist.
5. Prognoza folosește doar solduri restante (Active/Paid, balance > 0).

## 4. Dovadă
`B = G - P` => `G = P + B`. Net: `N = G - PT - C - E`.

## 5. Exemple
1. Fără plată: brut 500 => sold 500.
2. Parțial: 500-200 => sold 300.
3. Multiple: 200+100+200 => sold 0.
4. Restant: scadență 2027-01-01, azi 2027-01-02 => restant.
5. Fallback sosire: fără scadență => folosește sosirea.
6. Orizonturi: 200(05.01)+300(10.01)+150(20.01) => 1S=200,2S=500,1L=650.
7. Costuri: 500-40 => 460.
8. Tranzit: 510-10 => 500.
9. Profit complet: 1000-30-70-50 => 850 (sold 200).
10. Mai multe active: 415+165=580.
11. Anulată: exclusă.
12. Închisă: blochează disponibilitatea, nu bookable.

## 6. Mapare
| Funcție | Matematică |
|---|---|
| Sold | `gross - ΣPAYMENT` |
| Profit | `gross - pass-throughs - costs - owner expenses` |
| Prognoză | solduri restante Active/Paid, scadență sau sosire |
| Restant | `expectedDate < today` și `balance > 0` |

## 7. Verificare rapidă
Sumează PAYMENT/COST/PASSTHROUGH/EXPENSE și aplică formulele.
