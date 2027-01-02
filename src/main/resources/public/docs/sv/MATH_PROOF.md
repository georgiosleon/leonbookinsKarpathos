# MATH_PROOF.md — AssetFlow-matematik (Bevis och exempel)

Detta dokument förklarar AssetFlows penningberäkningar och ger konkreta exempel.

## 1. Pengamodell (sanningens källa)
Allt bygger på en huvudbok: `financial_lines`.

| Typ | Betydelse | Riktning | Effekt |
|---|---|---:|---|
| `PAYMENT` | Mottagen betalning | ↑ In | mottaget, saldo |
| `COST` | Bokningskostnad | ↓ Ut | kostnader/vinst |
| `PASSTHROUGH` | Insamlat men inte ägarens intäkt | • Neutral | genomgående/vinst |
| `EXPENSE` | Ägarens driftutgift | ↓ Ut | utgifter/vinst |

## 2. Formler
```text
receivedTotal     = Σ(PAYMENT)
costsTotal        = Σ(COST)
passThroughTotal  = Σ(PASSTHROUGH)
ownerExpenses     = Σ(EXPENSE)
balance           = grossTotal - receivedTotal
netBeforeOwnerTax = grossTotal - passThroughTotal - costsTotal - ownerExpenses
```

## 3. Invarianter
1. `grossTotal = receivedTotal + balance`
2. Genomgående är inte ägarens intäkt.
3. Ingen dubbelräkning.
4. Deterministisk beräkning.
5. Prognosen använder bara utestående saldon (Active/Paid, balance > 0).

## 4. Bevis
`B = G - P` => `G = P + B`. Netto: `N = G - PT - C - E`.

## 5. Exempel
1. Ingen betalning: brutto 500 => saldo 500.
2. Delbetalning: 500-200 => saldo 300.
3. Flera: 200+100+200 => saldo 0.
4. Försenad: förfallodatum 2027-01-01, idag 2027-01-02 => försenad.
5. Fallback ankomst: inget förfallodatum => använd ankomst.
6. Horisonter: 200(05/01)+300(10/01)+150(20/01) => 1V=200,2V=500,1M=650.
7. Kostnader: 500-40 => 460.
8. Genomgående: 510-10 => 500.
9. Full vinst: 1000-30-70-50 => 850 (saldo 200).
10. Flera tillgångar: 415+165=580.
11. Avbokad: exkluderas.
12. Stängd: blockerar tillgänglighet, inte bookable.

## 6. Mappning
| Funktion | Matematik |
|---|---|
| Saldo | `gross - ΣPAYMENT` |
| Vinst | `gross - pass-throughs - costs - owner expenses` |
| Prognos | utestående Active/Paid, förfallodatum eller ankomst |
| Försenad | `expectedDate < today` och `balance > 0` |

## 7. Snabb kontroll
Summera PAYMENT/COST/PASSTHROUGH/EXPENSE och använd formlerna.
