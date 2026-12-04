---
name: regle-metier
description: À utiliser quand une demande ajoute ou modifie une règle métier d’Escale — par exemple un tarif, des heures creuses, une disponibilité ou une réservation — avant toute modification de code dans packages/domain, même si la skill n’est pas nommée.
---

# Règle métier

1. Lire le domaine, les tests et la documentation existants. Lister les questions à clarifier avant de coder.
2. Rédiger la spec au format Étant donné / Quand / Alors avec `gabarit-spec.md`, puis trancher chaque question dans la spec.
3. Écrire les tests unitaires du domaine depuis la spec. Vérifier que chacun peut échouer et qu’ils échouent sur le comportement initial. Ne pas modifier les tests d’acceptation.
4. Implémenter la règle métier tâche par tâche, sans toucher aux tests.
5. Lancer les tests ciblés et le contrôle TypeScript ; mettre à jour plan et tâches.
