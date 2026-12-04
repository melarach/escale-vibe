# Journal

Une ligne par atelier suffit. Ce journal sert aux restitutions et à votre plan d’action.

Outil utilisé : copilot  · Modèle :gpt-6-luna

## Atelier 1 · prototype jetable

- Score `test:atelier1` : 6 / 8 · temps : 64s · tokens (ou % de contexte) : 69k
- Trois leçons :
  1. il faut toujours vérifier que l’agent a bien compris la question avant de lui demander de générer du code
  2. il est important de fournir des instructions claires et précises
  3. les erreurs de logique peuvent être difficiles à détecter sans un bon test

## Atelier 2 · AGENTS.md mesuré

| | A · sans | B · avec |
|---|---|---|
| Tests de l’atelier | … / 12 | … / 12 |
| Conventions respectées | … / 5 | … / 5 |
| Tours de l’agent | … | … |
| Dépendance ajoutée ? | … | … |

La ligne d’AGENTS.md la plus rentable : …

## Atelier 3 · spec, plan, TDD

- La question de l’agent la plus utile : …
- Un test refusé ou réécrit, et pourquoi : …
- Ce que la revue de diff a attrapé : …

## Atelier 4 · skill et hook

- La description de `regle-metier` a été élargie pour déclencher sans nommer la skill, avec l’exemple « ajouter un tarif / des heures creuses ». Le chargement effectif dans une session Copilot neuve n’est pas observable depuis le dépôt.
- Le hook `scripts/garde.mjs` a refusé des événements `preToolUse` simulés pour `rm -rf tmp` et une écriture dans `tests/acceptance/` (code 2, décision `deny`). `npm run test:atelier4` : 7/7.

## Atelier 5 · MCP

- Ce que l’agent a vu dans le navigateur : …
- Le bogue, en une phrase : …

## Atelier 6 · orchestration

- Le résumé de l’explorateur était-il suffisant pour planifier ? …
- Remarques du relecteur : …
- Tokens du contexte principal à la fin : … (Atelier 3 : …)

## Atelier 7 · outil mesuré

Fiche de lecture : voir `ateliers/atelier-07-plugin/README.md`.

| | A · sans | B · avec |
|---|---|---|
| Tokens ou % de contexte | … | … |
| Tours | … | … |
| Cause trouvée ? | … | … |

Décision : garder / désinstaller, parce que …

## Projet final

- Sessions : 4 lancées (session principale, auteur, relecteur, recherche technique arrêtée; 3 utiles) · session principale : 22,9 M tokens d’entrée, dont 22,3 M en cache, et 184,5 k tokens de sortie; sous-agents non inclus · interventions : 1 demande initiale, aucune clarification.
- La décision qui a tout changé : garder une file FIFO stricte par créneau et réserver temporairement la capacité promue jusqu’à confirmation ou expiration.
