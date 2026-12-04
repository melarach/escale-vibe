# Règle métier : tarif heures creuses

## Contexte

Une réservation qui commence avant 09:00 bénéficie de la remise historique
« heures creuses » de 30 %. L'heure de début s'interprète dans le fuseau de
l'espace. La réservation entière bénéficie de la remise, même si elle se
poursuit après 09:00.

## Critères

Étant donné un espace facturé 24,00 € par heure
quand une réservation d'une heure commence à 08:00, heure locale
alors son prix est de 16,80 €.

Étant donné un espace facturé 24,00 € par heure
quand une réservation commence exactement à 09:00
alors elle est facturée au tarif normal.

Étant donné un espace facturé 24,00 € par heure
quand une réservation commence à 08:30 et se termine après 09:00
alors la réservation entière bénéficie de la remise de 30 %.

Étant donné un espace situé dans un fuseau différent de Paris
quand une réservation commence avant 09:00 dans son fuseau local
alors elle bénéficie de la remise.

## Questions à trancher

- Quel est le taux et le critère de déclenchement ? — Décision : conserver la
  règle héritée documentée dans `tests/mesure/facturation-legacy.ts` : 30 % si
  la réservation commence avant 09:00.
- Quel fuseau utiliser ? — Décision : utiliser le fuseau de l'espace plutôt
  que de figer Paris, car le domaine gère également des espaces à Montréal.
- Une réservation franchissant 09:00 doit-elle être proratisée ? — Décision :
  appliquer la remise à toute la réservation, comme le fait la règle héritée.

## Codes et erreurs

Aucun code d'erreur supplémentaire.
