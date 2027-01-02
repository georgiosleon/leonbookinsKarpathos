# MATH_PROOF.md — Matematica di AssetFlow (Prova ed esempi)

Questo documento spiega i calcoli finanziari di AssetFlow, perché sono coerenti e mostra esempi concreti.

## 1. Modello denaro (fonte di verità)
Tutto si basa su un unico registro: `financial_lines`.

| Tipo | Significato | Direzione | Impatto |
|---|---|---:|---|
| `PAYMENT` | Pagamento ricevuto | ↑ Entrata | ricevuto, saldo |
| `COST` | Costo prenotazione (commissione/pulizia...) | ↓ Uscita | costi/profitto |
| `PASSTHROUGH` | Incassato ma non ricavo proprietario | • Neutro | pass-through/profitto |
| `EXPENSE` | Spesa operativa proprietario | ↓ Uscita | spese/profitto |

## 2. Formule
```text
receivedTotal     = Σ(PAYMENT)
costsTotal        = Σ(COST)
passThroughTotal  = Σ(PASSTHROUGH)
ownerExpenses     = Σ(EXPENSE)

balance           = grossTotal - receivedTotal
netBeforeOwnerTax = grossTotal - passThroughTotal - costsTotal - ownerExpenses
```

## 3. Invarianti
1. `grossTotal = receivedTotal + balance`
2. Il pass-through non è ricavo del proprietario.
3. Nessun doppio conteggio per tipo.
4. Calcolo deterministico.
5. La previsione usa solo saldi aperti (Active/Paid, balance > 0).

## 4. Prova
Sia `G=grossTotal`, `P=receivedTotal`, `B=balance`. `B = G - P` quindi `G = P + B`. Netto: `N = G - PT - C - E`.

## 5. Esempi
1. **Nessun pagamento:** lordo 500 => ricevuto 0, saldo 500.
2. **Parziale:** lordo 500, pagamento 200 => saldo 300.
3. **Multipli:** 200+100+200 => saldo 0.
4. **In ritardo:** oggi 2027-01-02, scadenza 2027-01-01, saldo 200 => in ritardo.
5. **Fallback arrivo:** senza scadenza, arrivo 2027-01-20 => data attesa=arrivo.
6. **Orizzonti:** 200 (2027-01-05), 300 (2027-01-10), 150 (2027-01-20) => 1S=200, 2S=500, 1M=650.
7. **Costi:** lordo 500, ricevuto 500, costi 40 => netto 460.
8. **Pass-through:** lordo 510, ricevuto 510, pass-through 10 => netto 500.
9. **Profit completo:** lordo 1000, ricevuto 800, costi 70, pass-through 30, spese 50 => saldo 200, netto 850.
10. **Più asset:** netto 415+165=580; verifica 700-10-55-55=580.
11. **Annullata:** esclusa da previsione/totali bookable.
12. **Chiusa:** blocca disponibilità, non ricavo bookable.

## 6. Mappatura
| Funzione | Matematica |
|---|---|
| Saldo | `gross - ΣPAYMENT` |
| Profitto | `gross - pass-throughs - costs - owner expenses` |
| Previsione | saldi aperti Active/Paid, scadenza o arrivo |
| Arretrato | `expectedDate < today` e `balance > 0` |

## 7. Controllo rapido
Somma PAYMENT=ricevuto; gross-ricevuto=saldo; somme COST/PASSTHROUGH/EXPENSE; netto = gross-pass-through-costi-spese.
