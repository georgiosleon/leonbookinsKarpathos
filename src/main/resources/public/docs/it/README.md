# AssetFlow (Prenotazioni Karpathos)

**Prenotazioni semplici. Soldi chiari. Decisioni sicure.**

AssetFlow è un'app pratica per gestire prenotazioni e denaro per piccole attività di noleggio di **camere, barche e biciclette**.

## Avvio rapido
```bash
mvn clean package
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Apri: <http://localhost:8080>

## Punti chiave
- Un sistema per camere, barche e biciclette
- Dashboard/calendario, arrivi/partenze
- Registro finanziario unico: pagamenti, costi, pass-through, spese
- Report: prenotazioni, profitto, previsione incassi, report legali camere

## Formule
```text
ricevuto = Σ pagamenti
saldo = lordo - ricevuto
netto prima tasse = lordo - pass-through - costi - spese
```
