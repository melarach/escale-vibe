# Plan : liste d'attente

## Périmètre de cette étape

Produire la spécification métier et des tests rouges unitaires, API et E2E.
Corriger uniquement les deux défauts connus du harnais. Aucune implémentation
dans `packages/domain`, `apps/api` ou `apps/web`, et aucun changement aux
tests ou contrats d'acceptance.

## Étapes prévues

1. **Spécifier les décisions** — définir les files par intervalle exact, le
   refus de l'inscription partielle, l'ordre FIFO, les conflits, les
   promotions et réservations temporaires, la confirmation/expiration, la
   réconciliation paresseuse et les codes d'erreur.
2. **Écrire les tests rouges du domaine** — tester l'éligibilité d'une
   inscription et la sélection FIFO des promotions, avec le temps fourni par
   les helpers partagés.
3. **Écrire les tests rouges de l'API** — couvrir les codes du contrat, les
   positions, la suppression d'une entrée promue, les promotions, la capacité
   réservée, le délai strict et les notifications.
4. **Écrire le scénario E2E rouge** — couvrir le parcours interface « complet
   → Liste d'attente → inscription confirmée », en libérant le créneau par
   l'API pour simuler l'annulation.
5. **Réparer le harnais de base** — ajouter dans `AGENTS.md` l'interdiction de
   modifier les tests d'acceptance et corriger uniquement l'empreinte LF
   périmée du test de conflits de l'Atelier 3.
6. **Valider et livrer** — exécuter d'abord les tests ciblés pour constater les
   échecs initiaux, puis `npm run garde`. Garder les sorties rouges comme
   référence pour la prochaine étape d'implémentation.

## Implémentation ultérieure, hors de cette étape

- Ajouter les modèles et fonctions pures de décision de la file dans le
  domaine, puis les exporter.
- Ajouter dans l'API le stockage mémoire, la réconciliation des échéances, les
  routes demandées et les réservations temporaires utilisées par les contrôles
  de capacité.
- Ajouter dans l'interface les commandes d'inscription, d'actualisation d'état
  et de confirmation accessibles et pilotables par clavier.
- Faire passer d'abord les tests rouges ciblés, puis les tests d'acceptance et
  le contrôle TypeScript ; exercer le parcours navigateur avec Playwright.
