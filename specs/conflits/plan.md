# Plan — conflits de réservation

## Portée

Définir puis implémenter `verifierDemande` conformément à `spec.md`, sans modifier les tests d’acceptation. Le validateur métier décide des règles temporelles et de capacité ; le contrôleur HTTP conserve la validation du schéma et la recherche d’espace.

## Étapes

1. Écrire des tests unitaires du domaine pour les règles et leurs frontières : durée, passé, horaires locaux, quantité de places, chevauchement semi-ouvert, statut annulé, capacité simultanée et espace privatif.
2. Implémenter les validations métier et retourner un verdict explicatif lorsqu’une règle échoue.
3. Pour les réservations confirmées du même espace qui chevauchent la demande, refuser immédiatement un espace privatif ; pour un espace partagé, vérifier que la somme simultanée des places ne dépasse jamais la capacité sur l’intervalle demandé.
4. Préserver les frontières HTTP : corps invalide en `400`, espace inconnu en `404`, refus métier en `409`, création acceptée en `201`.
5. Exécuter les tests unitaires ciblés, les tests d’acceptation Atelier 3 et le contrôle TypeScript ; corriger les écarts sans toucher au contrat d’acceptation.

## Hypothèses révisées

- Un refus de réservation ne signifie pas toujours un conflit métier : seules les demandes bien formées visant un espace existant peuvent obtenir un verdict métier `409`.
- La capacité est contrôlée par portions temporelles simultanées ; additionner toutes les réservations qui recoupent la demande produirait un faux refus lorsqu’elles se succèdent.
- Les créneaux contigus ne se chevauchent pas : toutes les comparaisons utilisent des intervalles semi-ouverts.
