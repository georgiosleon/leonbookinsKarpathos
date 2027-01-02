# MATH_PROOF.md — AssetFlow matematika (Bizonyítás és példák)

Ez a dokumentum elmagyarázza az AssetFlow pénzszámításait és konkrét példákat ad.

## 1. Pénzmodell (az igazság forrása)
Minden egyetlen főkönyvre épül: `financial_lines`.

| Típus | Jelentés | Irány | Hatás |
|---|---|---:|---|
| `PAYMENT` | Beérkezett befizetés | ↑ Be | beérkezett, egyenleg |
| `COST` | Foglalási költség | ↓ Ki | költségek/profit |
| `PASSTHROUGH` | Beszedve, de nem tulajdonosi bevétel | • Semleges | átutaló/profit |
| `EXPENSE` | Tulajdonosi működési kiadás | ↓ Ki | kiadások/profit |

## 2. Képletek
```text
receivedTotal     = Σ(PAYMENT)
costsTotal        = Σ(COST)
passThroughTotal  = Σ(PASSTHROUGH)
ownerExpenses     = Σ(EXPENSE)
balance           = grossTotal - receivedTotal
netBeforeOwnerTax = grossTotal - passThroughTotal - costsTotal - ownerExpenses
```

## 3. Invariánsok
1. `grossTotal = receivedTotal + balance`
2. Az átutaló nem tulajdonosi bevétel.
3. Nincs dupla számolás.
4. Determinisztikus számítás.
5. Az előrejelzés csak kintlévő egyenlegeket használ (Active/Paid, balance > 0).

## 4. Bizonyítás
`B = G - P` => `G = P + B`. Nettó: `N = G - PT - C - E`.

## 5. Példák
1. Nincs befizetés: bruttó 500 => egyenleg 500.
2. Részleges: 500-200 => egyenleg 300.
3. Több befizetés: 200+100+200 => egyenleg 0.
4. Késedelmes: esedékesség 2027-01-01, ma 2027-01-02 => késedelmes.
5. Érkezés fallback: nincs esedékesség => érkezés.
6. Horizontok: 200(01.05)+300(01.10)+150(01.20) => 1H=200,2H=500,1Hó=650.
7. Költségek: 500-40 => 460.
8. Átutaló: 510-10 => 500.
9. Teljes profit: 1000-30-70-50 => 850 (egyenleg 200).
10. Több eszköz: 415+165=580.
11. Lemondva: kizárva.
12. Lezárva: foglalhatóságot blokkol, nem bookable.

## 6. Leképezés
| Funkció | Matematika |
|---|---|
| Egyenleg | `gross - ΣPAYMENT` |
| Profit | `gross - pass-throughs - costs - owner expenses` |
| Előrejelzés | kintlévő Active/Paid, esedékesség vagy érkezés |
| Késedelmes | `expectedDate < today` és `balance > 0` |

## 7. Gyors ellenőrzés
Összegek: PAYMENT/COST/PASSTHROUGH/EXPENSE, majd képletek alkalmazása.
