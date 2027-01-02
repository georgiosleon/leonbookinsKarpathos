# AssetFlow (Rezervări Karpathos) — Ghid de business și cazuri de utilizare

> **Rezumat (pregătit pentru prezentare):** AssetFlow este un sistem simplu și de încredere pentru operațiuni și bani, pentru micile afaceri de închirieri care gestionează **camere, bărci și biciclete** într-un singur loc. Înregistrează rezervări, plăți, costuri, sume de tranzit și cheltuieli, și oferă rapoarte clare: *ce a intrat, ce a ieșit, ce este datorat și ce bani sunt așteptați.*

## 1. Ce este
| Ce gestionezi | Exemple |
|---|---|
| Active | Camere/apartamente, bărci, biciclete |
| Rezervări | Rezervări cu date, preț, status |
| Linii financiare | Plăți (intrare), costuri (ieșire), tranzit (neutru), cheltuieli (ieșire) |
| Rapoarte | Rezervări, profit, prognoză încasări, rapoarte legale camere (GR) |

## 2. Obiective
- Fără rezervări pierdute (dashboard + calendar)
- Știi cine datorează (brut/încasat/sold)
- Știi ce bani vin (prognoză 1S/2S/3S/1L/2L/3L/6L/Toate/Personalizat)
- Profit real (separare venituri/costuri/tranzit)
- Conformitate camere GR (STR/taxă turistică/housekeeping)

## 3. Scenarii
- **A:** Rezervare și plată mai târziu → sold automat → prognoză încasări.
- **B:** Operațiunea zilei → sosiri/plecări/șederi/în așteptare → housekeeping.
- **C:** Câți bani intră? → Rapoarte/Prognoză → orizont → PDF.
- **D:** Am câștigat? → Rapoarte/Profit → brut, costuri, tranzit, cheltuieli, net.

## 4. Valoare
| Problemă | Fără sistem | Cu AssetFlow |
|---|---|---|
| Informații împrăștiate | hârtie/foi de calcul | o fișă de rezervare |
| Plăți uitate | manual | sold + restanțe |
| Incertitudine cashflow | estimare | prognoză încasări |
| Confuzie profit | tranzit amestecat | separare clară |

## 5. Simboluri
- `↑` verde = intrare (sau așteptată)
- `↓` roșu = ieșire
- `•` gri = tranzit/neutru

## 6. Exemplu
Brut 500,00 €; plată 200,00 €; cost 25,00 €; tranzit 10,00 €.
Încasat=200,00 €, sold=300,00 € ↑, net înainte de taxe=465,00 €.
Prognoză (azi 2027-01-02): 300 € (2027-01-10) + 150 € (2027-01-20) => 1S=0, 2S=300, 1L=450.

## 7. Limite
SQLite pentru utilizare simplă; schema prin Hibernate `ddl-auto=update` (fără Flyway); prognoza depinde de scadențe (fără scadență = sosire).
