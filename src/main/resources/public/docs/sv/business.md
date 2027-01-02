# AssetFlow (Karpathos bokningar) — Affärs- och användarguide

> **Sammanfattning (presentationsklar):** AssetFlow är ett enkelt och pålitligt drift- och pengasystem för små uthyrningsföretag som hanterar **rum, båtar och cyklar** på ett ställe. Det registrerar bokningar, betalningar, kostnader, genomgående poster och utgifter och ger tydliga rapporter: *vad som kom in, vad som gick ut, vad som är skyldig och vilka pengar som förväntas.*

## 1. Vad det är
| Vad du hanterar | Exempel |
|---|---|
| Tillgångar | Rum/lägenheter, båtar, cyklar |
| Bokningar | Bokningar med datum, pris, status |
| Finansiella rader | Betalningar (in), kostnader (ut), genomgående (neutral), utgifter (ut) |
| Rapporter | Bokningar, vinst, kassaflödesprognos, lagstadgade rumsrapporter (GR) |

## 2. Mål
- Inte tappa bokningar (dashboard + kalender)
- Veta vem som är skyldig (brutto/mottaget/saldo)
- Veta vad som kommer in (prognos 1V/2V/3V/1M/2M/3M/6M/Alla/Anpassad)
- Veta verklig vinst (separera intäkter/kostnader/genomgående)
- Efterlevnad för GR-rum (STR/turistskatt/housekeeping)

## 3. Scenarier
- **A:** Boka och betala senare → automatiskt saldo → kassaflödesprognos.
- **B:** Dagens drift → ankomster/avresor/vistelser/väntande → housekeeping.
- **C:** Hur mycket kommer in? → Rapporter/Kassaflödesprognos → horisont → PDF.
- **D:** Tjänade vi pengar? → Rapporter/Vinst → brutto, kostnader, genomgående, utgifter, netto.

## 4. Värde
| Problem | Utan system | Med AssetFlow |
|---|---|---|
| Spridd info | papper/kalkylblad | en bokningspost |
| Glömda betalningar | manuellt | saldo + försenat |
| Kassaflödesosäkerhet | uppskattning | inflödesprognos |
| Vinstförvirring | genomgående blandat | tydlig separation |

## 5. Symboler
- `↑` grön = inflöde (eller förväntat)
- `↓` röd = utflöde
- `•` grå = genomgående/neutral

## 6. Exempel
Brutto 500,00 €; betalning 200,00 €; kostnad 25,00 €; genomgående 10,00 €.
Mottaget=200,00 €, saldo=300,00 € ↑, netto före skatt=465,00 €.
Prognos (idag 2027-01-02): 300 € (2027-01-10) + 150 € (2027-01-20) => 1V=0, 2V=300, 1M=450.

## 7. Begränsningar
SQLite för enkel användning; schema via Hibernate `ddl-auto=update` (ingen Flyway); prognos beror på förfallodatum (saknas = ankomst).
