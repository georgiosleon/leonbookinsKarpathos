# MATH_PROOF.md — Matematyka AssetFlow (Dowód i przykłady)

Ten dokument wyjaśnia obliczenia pieniężne w AssetFlow i pokazuje konkretne przykłady.

## 1. Model pieniędzy (źródło prawdy)
Wszystko opiera się na jednym rejestrze: `financial_lines`.

| Typ | Znaczenie | Kierunek | Wpływ |
|---|---|---:|---|
| `PAYMENT` | Otrzymana płatność | ↑ Wpływ | otrzymane, saldo |
| `COST` | Koszt rezerwacji | ↓ Wypływ | koszty/zysk |
| `PASSTHROUGH` | Zebrane, ale nie dochód właściciela | • Neutralne | przechodnie/zysk |
| `EXPENSE` | Wydatek operacyjny właściciela | ↓ Wypływ | wydatki/zysk |

## 2. Wzory
```text
receivedTotal     = Σ(PAYMENT)
costsTotal        = Σ(COST)
passThroughTotal  = Σ(PASSTHROUGH)
ownerExpenses     = Σ(EXPENSE)
balance           = grossTotal - receivedTotal
netBeforeOwnerTax = grossTotal - passThroughTotal - costsTotal - ownerExpenses
```

## 3. Niezmienniki
1. `grossTotal = receivedTotal + balance`
2. Przechodnie nie są dochodem właściciela.
3. Brak podwójnego liczenia.
4. Deterministyczne obliczenia.
5. Prognoza używa tylko zaległych sald (Active/Paid, balance > 0).

## 4. Dowód
`B = G - P` => `G = P + B`. Netto: `N = G - PT - C - E`.

## 5. Przykłady
1. Brak płatności: brutto 500 => saldo 500.
2. Częściowa: 500-200 => saldo 300.
3. Wiele: 200+100+200 => saldo 0.
4. Zaległe: termin 2027-01-01, dziś 2027-01-02 => zaległe.
5. Fallback przyjazd: brak terminu => użyj przyjazdu.
6. Horyzonty: 200(05.01)+300(10.01)+150(20.01) => 1T=200,2T=500,1M=650.
7. Koszty: 500-40 => 460.
8. Przechodnie: 510-10 => 500.
9. Pełny zysk: 1000-30-70-50 => 850 (saldo 200).
10. Wiele zasobów: 415+165=580.
11. Anulowana: wykluczona.
12. Zamknięta: blokuje dostępność, nie bookable.

## 6. Mapowanie
| Funkcja | Matematyka |
|---|---|
| Saldo | `gross - ΣPAYMENT` |
| Zysk | `gross - pass-throughs - costs - owner expenses` |
| Prognoza | zaległe salda Active/Paid, termin lub przyjazd |
| Zaległe | `expectedDate < today` i `balance > 0` |

## 7. Szybka kontrola
Zsumuj PAYMENT/COST/PASSTHROUGH/EXPENSE i zastosuj wzory.
