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
- [x] Vérifier `npm run garde`, puis créer le commit red-only `849982c`.

## Étapes ultérieures, après cette livraison

- [x] Implémenter les décisions pures de la liste d'attente dans le domaine.
- [x] Implémenter stockage, routes, échéances paresseuses, promotions et
  notifications dans l'API.
- [x] Implémenter le parcours de liste d'attente, d'actualisation et de
  confirmation accessible dans le web.
- [x] `npm run garde` : 15 fichiers intacts.
- [x] Tests domaine/API ciblés exécutés : 13 passent, un code d'erreur attendu
  diffère entre le test API ajouté (`NON_PROMU`) et l'acceptance immuable
  (`NON_PROMUE`). L'API suit l'acceptance.
- [x] `npm run test:projet` : 11 tests passent.
- [x] `npm run check` : passe.
- [x] E2E Playwright isolé sur les ports 4311/5311 : 1 test passe. Le port 4310
  et le Vite existant sont restés intacts ; la configuration temporaire a été
  supprimée.
- [x] `npm test` exécuté : 83 passent ; le même désaccord `NON_PROMU` /
  `NON_PROMUE` laisse un test API en échec.
- [ ] Résoudre avec l'équipe le code canonique `NON_PROMU` / `NON_PROMUE` avant
  de modifier les attentes de test.
