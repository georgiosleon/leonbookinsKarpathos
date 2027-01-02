# AssetFlow (Prenotazioni Karpathos) — Guida business e casi d'uso

> **Riepilogo (pronto per presentazione):** AssetFlow è un sistema semplice e affidabile per operatività e denaro, pensato per piccole attività di noleggio che gestiscono **camere, barche e biciclette** in un unico posto. Registra prenotazioni, pagamenti, costi, pass-through e spese, trasformandoli in report chiari di cui il proprietario può fidarsi: *cosa è entrato, cosa è uscito, cosa è dovuto e quali soldi sono attesi.*

---

## 1. Cos'è il prodotto

**AssetFlow** aiuta una piccola attività a gestire il quotidiano e capire i soldi senza fogli di calcolo.

| Cosa gestisci | Esempi |
|---|---|
| Asset | Camere/appartamenti, barche, biciclette |
| Prenotazioni | Prenotazioni clienti con date, prezzo, stato |
| Righe finanziarie | Pagamenti (entrata), costi (uscita), pass-through (neutro), spese (uscita) |
| Report | Riepilogo prenotazioni, profitto, previsione incassi, report normativi camere (GR) |

**Principio KISS:** un sistema, un flusso prenotazione, un registro finanziario, report chiari.

---

## 2. Obiettivi

| Obiettivo | Risultato | Funzionalità |
|---|---|---|
| Non perdere prenotazioni | Sapere chi arriva/parte | Dashboard + calendario |
| Sapere chi deve pagare | Lordo/ricevuto/saldo | Finanze prenotazione + “Richiede attenzione” |
| Sapere cosa entrerà | Previsione saldi dovuti | Previsione incassi (1S/2S/3S/1M/2M/3M/6M/Tutto/Personalizzato) |
| Conoscere il vero profitto | Separare ricavi/costi/pass-through | Report profitto |
| Conformità (camere GR) | Report legali/operativi | STR / tassa soggiorno / housekeeping |

---

## 3. Stakeholder

| Ruolo | Esigenza | Schermate principali |
|---|---|---|
| Proprietario | Profitto, entrate, arretrati | Dashboard, Report |
| Manager/Operatore | Operatività quotidiana | Dashboard, Prenotazioni, Calendario |
| Commercialista | Totali precisi, export | Report, Spese, PDF |

---

## 4. Scenari chiave

### Scenario A — “Il cliente prenota e paga dopo”
1. Crea asset (camera/barca/bicicletta).
2. Crea prenotazione (cliente, date, totale lordo, scadenza).
3. Registra i pagamenti quando arrivano.
4. Il sistema calcola il saldo automaticamente.
5. La previsione incassi mostra quando il denaro è atteso.

### Scenario B — “Operatività del giorno”
1. Apri la dashboard.
2. Controlla arrivi/partenze/soggiorni/in sospeso.
3. Aggiorna housekeeping.
4. Apri la prenotazione per pagamento/dettagli.

### Scenario C — “Quanti soldi entreranno?”
1. Report → Previsione incassi.
2. Scegli orizzonte (1S/2S/3S/1M/2M/3M/6M/Tutto/Personalizzato).
3. Controlla entrate attese, arretrati, elenco.
4. Esporta PDF.

### Scenario D — “Abbiamo guadagnato?”
1. Report → Profitto.
2. Scegli periodo/tipo asset.
3. Controlla lordo, costi, pass-through, spese, netto prima delle tasse.

---

## 5. Valore

| Problema | Senza sistema | Con AssetFlow |
|---|---|---|
| Info sparse | carta/fogli di calcolo | una scheda prenotazione |
| Pagamenti dimenticati | controllo manuale | saldo + arretrati |
| Incertezza cassa | stima | previsione incassi |
| Confusione profitto | pass-through mischiato | separazione chiara |
| Più tipi di noleggio | strumenti diversi | un solo sistema |

---

## 6. Report

| Report | Domanda | Significato soldi |
|---|---|---|
| Prenotazioni | Quali prenotazioni ci sono? | lordo/ricevuto/saldo |
| Previsione incassi | Quali soldi sono attesi? | saldi non pagati |
| Profitto | Quanto abbiamo guadagnato davvero? | lordo - pass-through - costi - spese |
| Normativi (camere) | Cosa va dichiarato? | importi legali camere |

### Simboli denaro
- `↑` verde = entrata (o entrata attesa)
- `↓` rosso = uscita
- `•` grigio = pass-through/neutro (non è ricavo del proprietario)

---

## 7. Esempio (Appendice A)

### Esempio 1 — Camera con pagamento parziale
- Lordo: **500,00 €**
- Pagamento: **200,00 €**
- Costo (commissione): **25,00 €**
- Pass-through (tassa soggiorno): **10,00 €** (neutro)

**Calcolo:**
- Ricevuto = 200,00 €
- Saldo (atteso) = 500,00 € − 200,00 € = **300,00 €** ↑
- Netto prima tasse = 500,00 € − 10,00 € − 25,00 € − 0,00 € = **465,00 €**

### Esempio 2 — Previsione incassi
Oggi = 2027-01-02. Saldo 300 € in scadenza 2027-01-10, altro 150 € (senza scadenza, arrivo 2027-01-20).

- 1S (fino 2027-01-09): 0 €
- 2S (fino 2027-01-16): 300 €
- 1M (fino 2027-02-02): 450 €

---

## 8. Limiti (onesti)
- SQLite è adatto a uso semplice/singola istanza.
- Lo schema è gestito da Hibernate `ddl-auto=update` (niente Flyway per ora).
- La previsione dipende dalla qualità delle scadenze; se manca, si usa l'arrivo (stima).
