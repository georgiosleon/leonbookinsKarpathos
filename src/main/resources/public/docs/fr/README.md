# AssetFlow (Réservations Karpathos)

**Réservations simples. Argent clair. Décisions sûres.**

AssetFlow est une application pratique de réservations et de gestion financière pour petites entreprises de location de **chambres, bateaux et vélos**.

## Démarrage rapide
### Build
```bash
mvn clean package
```
### Lancer
```bash
java -jar target/leonbookinsKarpathos-2.0.2.jar
```
Ouvrir : <http://localhost:8080>

## Points clés
- Un seul système pour chambres, bateaux, vélos
- Tableau de bord/calendrier, arrivées/départs
- Registre financier unique : paiements, coûts, montants de passage, dépenses
- Rapports : réservations, profit, prévision de trésorerie, rapports réglementaires chambres
- Prévision d'encaissements + en retard

## Formules
```text
reçu = Σ paiements
solde = brut - reçu
net avant impôt = brut - passage - coûts - dépenses
```

Pour les détails complets, voir les documents anglais.
