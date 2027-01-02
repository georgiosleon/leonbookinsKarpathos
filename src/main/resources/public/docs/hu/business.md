# AssetFlow (Karpathos foglalások) — Üzleti és használati útmutató

> **Összefoglaló (bemutatásra kész):** Az AssetFlow egy egyszerű, megbízható működési és pénzügyi rendszer kis bérbeadó vállalkozásoknak, amelyek **szobákat, hajókat és bicikliket** kezelnek egy helyen. Rögzíti a foglalásokat, befizetéseket, költségeket, átutaló tételeket és kiadásokat, és világos riportokat ad: *mi jött be, mi ment ki, mi van hátra és milyen pénz várható.*

## 1. Mi ez
| Mit kezelsz | Példák |
|---|---|
| Eszközök | Szobák/apartmanok, hajók, biciklik |
| Foglalások | Foglalások dátumokkal, árral, státusszal |
| Pénzügyi sorok | Befizetések (be), költségek (ki), átutaló (semleges), kiadások (ki) |
| Riportok | Foglalások, profit, beáramlás előrejelzés, szobák jogi riportjai (GR) |

## 2. Célok
- Ne vesszenek el foglalások (dashboard + naptár)
- Tudni ki tartozik (bruttó/beérkezett/egyenleg)
- Tudni mi érkezik (előrejelzés 1H/2H/3H/1Hó/2Hó/3Hó/6Hó/Mind/Egyéni)
- Valós profit (bevétel/költség/átutaló szétválasztása)
- Megfelelés GR szobákhoz (STR/idegenforgalmi adó/takarítás)

## 3. Forgatókönyvek
- **A:** Foglalás, későbbi fizetés → automatikus egyenleg → cash forecast.
- **B:** Napi működés → érkezések/távozások/tartózkodások/függők → takarítás.
- **C:** Mennyi pénz jön? → Riportok/Cash forecast → horizont → PDF.
- **D:** Kerestünk pénzt? → Riportok/Profit → bruttó, költségek, átutaló, kiadások, nettó.

## 4. Érték
| Probléma | Rendszer nélkül | AssetFlow-val |
|---|---|---|
| Szétszórt infók | papír/táblázat | egy foglalási lap |
| Elfelejtett befizetések | kézi | egyenleg + késedelem |
| Cashflow bizonytalanság | becslés | beáramlás előrejelzés |
| Profit zavar | átutaló keverve | tiszta szétválasztás |

## 5. Jelek
- `↑` zöld = bejövő (vagy várható)
- `↓` piros = kimenő
- `•` szürke = átutaló/semleges

## 6. Példa
Bruttó 500,00 €; befizetés 200,00 €; költség 25,00 €; átutaló 10,00 €.
Beérkezett=200,00 €, egyenleg=300,00 € ↑, adó előtti nettó=465,00 €.
Előrejelzés (ma 2027-01-02): 300 € (2027-01-10) + 150 € (2027-01-20) => 1H=0, 2H=300, 1Hó=450.

## 7. Korlátok
SQLite egyszerű használatra; séma Hibernate `ddl-auto=update` (nincs Flyway); előrejelzés az esedékességektől függ (ha nincs, érkezés).
