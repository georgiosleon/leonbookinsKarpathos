# AssetFlow (Réservations Karpathos) — Guide métier & cas d'usage

> **Résumé (prêt à présenter) :** AssetFlow est un système simple et fiable d'exploitation et de gestion financière pour les petites entreprises de location qui gèrent **chambres, bateaux et vélos** au même endroit. Il enregistre les réservations, paiements, coûts, montants de passage et dépenses, puis les transforme en rapports clairs auxquels le propriétaire peut faire confiance : *ce qui est entré, ce qui est sorti, ce qui est dû et ce qui devrait arriver.*

---

## 1. Qu'est-ce que le produit

**AssetFlow** aide une petite entreprise à gérer le quotidien et à comprendre son argent sans tableurs.

| Ce que vous gérez | Exemples |
|---|---|
| Actifs | Chambres/appartements, bateaux, vélos |
| Réservations | Réservations clients avec dates, prix, statut |
| Lignes financières | Paiements (entrée), coûts (sortie), pass-through (neutre), dépenses (sortie) |
| Rapports | Résumé réservations, profit, prévision d'encaissements, rapports réglementaires chambres (GR) |

**Principe KISS :** un seul système, un seul flux de réservation, un seul registre financier, des rapports clairs.

---

## 2. Objectifs

| Objectif | Ce qu'il permet | Fonctionnalité |
|---|---|---|
| Ne pas perdre de réservations | Savoir qui arrive/part | Tableau de bord + calendrier |
| Savoir qui doit de l'argent | Brut/reçu/solde | Finances de réservation + “À surveiller” |
| Savoir ce qui va rentrer | Prévision des soldes dus | Prévision de trésorerie (1S/2S/3S/1M/2M/3M/6M/Tout/Personnalisé) |
| Connaître le vrai profit | Séparer revenus/coûts/pass-through | Rapport de profit |
| Conformité (chambres GR) | Rapports légaux/opérationnels | STR / taxe de séjour / ménage |

---

## 3. Parties prenantes

| Rôle | Besoin | Écrans principaux |
|---|---|---|
| Propriétaire | Profit, entrées, retards | Tableau de bord, Rapports |
| Gestionnaire/Opérateur | Gestion quotidienne | Tableau de bord, Réservations, Calendrier |
| Comptable | Totaux exacts, exports | Rapports, Dépenses, PDF |

---

## 4. Scénarios clés

### Scénario A — « Le client réserve et paie plus tard »
1. Créer un actif (chambre/bateau/vélo).
2. Créer une réservation (client, dates, total brut, échéance).
3. Enregistrer les paiements quand ils arrivent.
4. Le système calcule le solde automatiquement.
5. La prévision de trésorerie montre quand l'argent est attendu.

### Scénario B — « Gestion de la journée »
1. Ouvrir le tableau de bord.
2. Vérifier arrivées/départs/séjours/en attente.
3. Mettre à jour le ménage.
4. Ouvrir une réservation pour paiement/détails.

### Scénario C — « Combien d'argent va rentrer ? »
1. Rapports → Prévision de trésorerie.
2. Choisir un horizon (1S/2S/3S/1M/2M/3M/6M/Tout/Personnalisé).
3. Vérifier entrées attendues, retards, liste.
4. Exporter en PDF.

### Scénario D — « Avons-nous gagné de l'argent ? »
1. Rapports → Profit.
2. Choisir période/type d'actif.
3. Vérifier brut, coûts, pass-through, dépenses, net avant taxe.

---

## 5. Valeur

| Problème | Sans système | Avec AssetFlow |
|---|---|---|
| Infos dispersées | papiers/tableurs | une fiche réservation |
| Paiements oubliés | suivi manuel | solde + retards |
| Incertitude de trésorerie | estimation | prévision d'encaissements |
| Confusion sur le profit | pass-through mélangé | séparation claire |
| Plusieurs types de location | outils différents | un seul système |

---

## 6. Rapports

| Rapport | Question | Signification argent |
|---|---|---|
| Réservations | Quelles réservations ont eu lieu ? | brut/reçu/solde |
| Prévision trésorerie | Quel argent est attendu ? | soldes impayés |
| Profit | Qu'avons-nous réellement gagné ? | brut - pass-through - coûts - dépenses |
| Réglementaires (chambres) | Que faut-il déclarer ? | montants légaux chambres |

### Symboles argent
- `↑` vert = entrée (ou entrée attendue)
- `↓` rouge = sortie
- `•` gris = pass-through/neutre (pas un revenu propriétaire)

---

## 7. Exemple (Annexe A)

### Exemple 1 — Chambre avec paiement partiel
- Brut : **500,00 €**
- Paiement : **200,00 €**
- Coût (commission) : **25,00 €**
- Pass-through (taxe de séjour) : **10,00 €** (neutre)

**Calcul :**
- Reçu = 200,00 €
- Solde (attendu) = 500,00 € − 200,00 € = **300,00 €** ↑
- Net avant taxe = 500,00 € − 10,00 € − 25,00 € − 0,00 € = **465,00 €**

### Exemple 2 — Prévision de trésorerie
Aujourd'hui = 2027-01-02. Solde 300 € dû le 2027-01-10, autre 150 € (sans échéance, arrivée 2027-01-20).

- 1S (jusqu'au 2027-01-09) : 0 €
- 2S (jusqu'au 2027-01-16) : 300 €
- 1M (jusqu'au 2027-02-02) : 450 €

---

## 8. Limites (honnêtes)
- SQLite convient à un usage simple/mono-instance.
- Le schéma est géré par Hibernate `ddl-auto=update` (pas encore de Flyway).
- La prévision dépend de la qualité des échéances ; si absente, la date d'arrivée est utilisée (estimation).
