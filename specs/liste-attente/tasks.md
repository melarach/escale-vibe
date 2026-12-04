# Tâches : liste d'attente

## Étape spec/tests rouges

- [x] Lire le contrat existant sans le modifier.
- [x] Trancher les questions métier et rédiger `spec.md`.
- [x] Ajouter les tests unitaires du domaine hors acceptance.
- [x] Ajouter les tests ciblés de l'API hors acceptance.
- [x] Ajouter le scénario E2E « complet → Liste d'attente → inscription confirmée ».
- [x] Exécuter `npm test` avant la correction ciblée d'AGENTS : l'échec de
  convention sur l'absence de règle sur les tests d'acceptance a été reproduit.
- [x] Exécuter les tests domaine/API/E2E ciblés avant toute implémentation :
  le module de domaine et les routes API manquent, et l'interface initiale
  n'offre pas l'action « Liste d'attente ».
- [x] Ajouter la règle acceptance dans `AGENTS.md` et mettre à jour uniquement
  l'empreinte périmée dans `scripts/empreintes.json`.
- [ ] Vérifier `npm run garde`, puis créer le commit red-only.

## Étapes ultérieures, après cette livraison

- [ ] Implémenter les décisions pures de la liste d'attente dans le domaine.
- [ ] Implémenter stockage, routes, échéances paresseuses, promotions et
  notifications dans l'API.
- [ ] Implémenter le parcours de liste d'attente et de confirmation dans le web.
- [ ] Faire passer les tests ciblés, l'acceptance, le contrôle TypeScript et
  l'E2E Playwright ; exercer aussi l'E2E via Playwright MCP.
