# MATH_PROOF.md — Mathématiques AssetFlow (Preuve & Exemples)

Ce document explique les calculs financiers d'AssetFlow, pourquoi ils sont cohérents, et donne des exemples concrets.

## 1. Modèle monétaire (source de vérité)
Toute l'argent est basé sur un seul registre : `financial_lines`.

| Type de ligne | Signification | Direction | Impact |
|---|---|---:|---|
| `PAYMENT` | Paiement reçu | ↑ Entrée | reçu, solde |
| `COST` | Coût lié à la réservation (commission/nettoyage...) | ↓ Sortie | coûts/profit |
| `PASSTHROUGH` | Collecté mais pas un revenu propriétaire | • Neutre | pass-through/profit |
| `EXPENSE` | Dépense opérationnelle propriétaire | ↓ Sortie | dépenses/profit |

## 2. Formules principales
```text
receivedTotal     = Σ(PAYMENT)
costsTotal        = Σ(COST)
passThroughTotal  = Σ(PASSTHROUGH)
ownerExpenses     = Σ(EXPENSE)

balance           = grossTotal - receivedTotal
netBeforeOwnerTax = grossTotal - passThroughTotal - costsTotal - ownerExpenses
```

## 3. Invariants (toujours vrais)
1. **Identité du solde :** `grossTotal = receivedTotal + balance`
2. **Le pass-through n'est pas un revenu propriétaire.**
3. **Pas de double comptage par type.**
4. **Calcul déterministe :** mêmes données => mêmes résultats.
5. **La prévision de trésorerie utilise uniquement les soldes impayés (Active/Paid, balance > 0).**

## 4. Preuve
Soit `G=grossTotal`, `P=receivedTotal`, `B=balance`. Le code calcule `B = G - P`, donc `G = P + B`. Chaque euro du brut est soit déjà reçu (`P`), soit encore attendu (`B`).
Pour le net : `N = G - PT - C - E` (PT pass-through, C coûts, E dépenses).

## 5. Exemples
1. **Aucun paiement :** brut 500 => reçu 0, solde 500.
2. **Paiement partiel :** brut 500, paiement 200 => reçu 200, solde 300.
3. **Paiements multiples :** 200+100+200 => solde 0.
4. **En retard :** aujourd'hui 2027-01-02, échéance 2027-01-01, brut 300, reçu 100 => solde 200, en retard.
5. **Repli sur arrivée :** pas d'échéance, arrivée 2027-01-20, solde 150 => date attendue = arrivée (estimation).
6. **Horizons :** A 200 (2027-01-05), B 300 (2027-01-10), C 150 (2027-01-20) => 1S=200, 2S=500, 1M=650.
7. **Coûts de réservation :** brut 500, reçu 500, coûts 40 => net après coûts 460.
8. **Pass-through (neutre) :** brut 510, reçu 510, pass-through 10 => net 500.
9. **Rapport profit complet :** brut 1000, reçu 800, coûts 70, pass-through 30, dépenses 50 => solde 200, net 850.
10. **Plusieurs actifs :** net 415+165=580 ; vérification 700-10-55-55=580.
11. **Annulée :** CANCELLED => exclue des prévisions/totaux bookable.
12. **Fermée :** CLOSED bloque la disponibilité mais n'est pas un revenu bookable.

## 6. Correspondance fonctionnalités
| Fonctionnalité | Math |
|---|---|
| Solde réservation | `gross - ΣPAYMENT` |
| Statut paiement | seuils balance/received |
| Rapport profit | gross - pass-throughs - costs - owner expenses |
| Prévision trésorerie | soldes impayés Active/Paid, échéance ou arrivée |
| En retard | expectedDate < today et balance > 0 |

## 7. Vérification rapide
1. Somme PAYMENT = reçu
2. gross - reçu = solde
3. Somme COST = coûts
4. Somme PASSTHROUGH = pass-through
5. Net = gross - pass-through - coûts - dépenses
