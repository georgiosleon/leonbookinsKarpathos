# MATH_PROOF.md — Matematika AssetFlow (Důkaz a příklady)

Tento dokument vysvětluje peněžní výpočty v AssetFlow a ukazuje konkrétní příklady.

## 1. Peněžní model (zdroj pravdy)
Vše je založeno na jednom registru: `financial_lines`.

| Typ | Význam | Směr | Dopad |
|---|---|---:|---|
| `PAYMENT` | Přijatá platba | ↑ Příjem | přijato, zůstatek |
| `COST` | Náklad rezervace | ↓ Výdaj | náklady/zisk |
| `PASSTHROUGH` | Vybráno, ale ne příjem majitele | • Neutrální | průchozí/zisk |
| `EXPENSE` | Provozní výdaj majitele | ↓ Výdaj | výdaje/zisk |

## 2. Vzorce
```text
receivedTotal     = Σ(PAYMENT)
costsTotal        = Σ(COST)
passThroughTotal  = Σ(PASSTHROUGH)
ownerExpenses     = Σ(EXPENSE)
balance           = grossTotal - receivedTotal
netBeforeOwnerTax = grossTotal - passThroughTotal - costsTotal - ownerExpenses
```

## 3. Invarianty
1. `grossTotal = receivedTotal + balance`
2. Průchozí není příjem majitele.
3. Žádné dvojí započítání.
4. Deterministický výpočet.
5. Prognóza používá jen neuhrazené zůstatky (Active/Paid, balance > 0).

## 4. Důkaz
`B = G - P` => `G = P + B`. Čisté: `N = G - PT - C - E`.

## 5. Příklady
1. Bez platby: hrubé 500 => zůstatek 500.
2. Částečná: 500-200 => zůstatek 300.
3. Více plateb: 200+100+200 => zůstatek 0.
4. Po splatnosti: splatnost 2027-01-01, dnes 2027-01-02 => po splatnosti.
5. Fallback příjezd: bez splatnosti => použije se příjezd.
6. Horizonty: 200(05.01)+300(10.01)+150(20.01) => 1T=200,2T=500,1M=650.
7. Náklady: 500-40 => 460.
8. Průchozí: 510-10 => 500.
9. Plný zisk: 1000-30-70-50 => 850 (zůstatek 200).
10. Více aktiv: 415+165=580.
11. Zrušená: vyloučena.
12. Uzavřená: blokuje dostupnost, není bookable.

## 6. Mapování
| Funkce | Matematika |
|---|---|
| Zůstatek | `gross - ΣPAYMENT` |
| Zisk | `gross - pass-throughs - costs - owner expenses` |
| Prognóza | neuhrazené Active/Paid, splatnost nebo příjezd |
| Po splatnosti | `expectedDate < today` a `balance > 0` |

## 7. Rychlá kontrola
Sečtěte PAYMENT/COST/PASSTHROUGH/EXPENSE a použijte vzorce.
