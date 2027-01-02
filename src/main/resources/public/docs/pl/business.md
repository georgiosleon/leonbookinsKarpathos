# AssetFlow (Rezerwacje Karpathos) — Przewodnik biznesowy i przypadki użycia

> **Podsumowanie (gotowe do prezentacji):** AssetFlow to prosty, niezawodny system operacyjno-finansowy dla małych firm wynajmu, które zarządzają **pokojami, łodziami i rowerami** w jednym miejscu. Rejestruje rezerwacje, płatności, koszty, kwoty przechodnie i wydatki, a następnie zamienia je w czytelne raporty: *co wpłynęło, co wyszło, co jest należne i jakie pieniądze są oczekiwane.*

## 1. Co to jest
| Co zarządzasz | Przykłady |
|---|---|
| Zasoby | Pokoje/apartamenty, łodzie, rowery |
| Rezerwacje | Rezerwacje z datami, ceną, statusem |
| Linie finansowe | Płatności (wejście), koszty (wyjście), przechodnie (neutralne), wydatki (wyjście) |
| Raporty | Rezerwacje, zysk, prognoza wpływów, raporty prawne pokoi (GR) |

## 2. Cele
- Nie gubić rezerwacji (dashboard + kalendarz)
- Wiedzieć kto jest winny (brutto/otrzymane/saldo)
- Wiedzieć co wpłynie (prognoza 1T/2T/3T/1M/2M/3M/6M/Wszystko/Własny)
- Znać prawdziwy zysk (oddzielić przychody/koszty/przechodnie)
- Zgodność dla pokoi GR (STR/opłata klimatyczna/housekeeping)

## 3. Scenariusze
- **A:** Rezerwacja i płatność później → saldo automatyczne → prognoza wpływów.
- **B:** Dzień pracy → przyjazdy/wyjazdy/pobyty/oczekujące → housekeeping.
- **C:** Ile wpłynie? → Raporty/Prognoza wpływów → horyzont → PDF.
- **D:** Czy zarobiliśmy? → Raporty/Zysk → brutto, koszty, przechodnie, wydatki, netto.

## 4. Wartość
| Problem | Bez systemu | Z AssetFlow |
|---|---|---|
| Rozproszone info | papier/arkusze | jedna karta rezerwacji |
| Zapomniane płatności | ręcznie | saldo + zaległości |
| Niepewność cashflow | szacunek | prognoza wpływów |
| Zamieszanie z zyskiem | przechodnie mieszane | jasny podział |

## 5. Symbole
- `↑` zielony = wpływ (lub oczekiwany)
- `↓` czerwony = wydatek
- `•` szary = przechodnie/neutralne

## 6. Przykład
Brutto 500,00 €; płatność 200,00 €; koszt 25,00 €; przechodnie 10,00 €.
Otrzymane=200,00 €, saldo=300,00 € ↑, netto przed podatkiem=465,00 €.
Prognoza (dziś 2027-01-02): 300 € (2027-01-10) + 150 € (2027-01-20) => 1T=0, 2T=300, 1M=450.

## 7. Ograniczenia
SQLite dla prostego użycia; schema przez Hibernate `ddl-auto=update` (bez Flyway); prognoza zależy od terminów (brak terminu = data przyjazdu).
