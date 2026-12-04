# Règle des conflits de réservation

> Atelier 3 · contrat de validation d’une demande de réservation.
> Les heures sont des instants ISO 8601 ; les horaires d’ouverture s’interprètent dans le fuseau de l’espace.

## Critères

### Capacité d’un espace partagé

Étant donné une salle partagée de 8 places
et une réservation confirmée de 6 places de 09:00 à 10:00
quand une demande de 4 places s’étend de 09:30 à 11:00
alors elle est refusée avec le code `CAPACITE_DEPASSEE` et un message explicatif.

Étant donné la même salle et la même réservation confirmée
quand une demande de 2 places s’étend de 09:30 à 11:00
alors elle est acceptée, car la capacité n’est pas dépassée.

Étant donné une salle partagée de 8 places
et deux réservations confirmées successives de 5 places, de 09:00 à 10:00 puis de 10:00 à 11:00
quand une demande de 3 places couvre 09:00–11:00
alors elle est acceptée, car la capacité s’évalue au moment le plus chargé et non en additionnant des réservations qui ne se chevauchent pas.

Étant donné les mêmes réservations confirmées
quand une demande de 4 places couvre 09:00–11:00
alors elle est refusée avec le code `CAPACITE_DEPASSEE`, car la capacité serait dépassée pendant chaque heure.

### Chevauchement et espace privatif

Étant donné un bureau privatif avec une réservation confirmée de 09:00 à 10:00
quand une demande porte sur 10:00–11:00
alors elle est acceptée, car les intervalles sont semi-ouverts `[début, fin[` et leurs bornes qui se touchent ne constituent pas un chevauchement.

Étant donné un bureau privatif avec une réservation confirmée de 09:00 à 10:00
quand une demande porte sur 09:30–10:30
alors elle est refusée avec le code `CRENEAU_OCCUPE`, même si la demande n’est que d’une place.

Étant donné un espace avec une réservation annulée qui chevauche une demande
quand la demande est validée
alors la réservation annulée n’empêche pas l’acceptation et ne consomme aucune capacité.

### Validité de la demande et horaires

Étant donné un instant de référence
quand le début de la demande est antérieur à cet instant
alors elle est refusée avec le code `DANS_LE_PASSE`.

Étant donné une demande dont la fin est égale ou antérieure au début
quand elle est validée
alors elle est refusée avec le code `DUREE_INVALIDE`.

Étant donné une demande dont le nombre de places est inférieur à 1, non entier ou supérieur à la capacité de l’espace
quand elle est validée
alors elle est refusée avec le code `PLACES_INVALIDES`.

Étant donné une salle ouverte du lundi au vendredi de 08:00 à 20:00, heure locale
quand une demande commence avant 08:00, finit après 20:00 ou tombe un jour de fermeture
alors elle est refusée avec le code `HORS_HORAIRES`.

Étant donné cette même salle et une demande de 08:00 à 20:00 un jour d’ouverture
quand elle est validée
alors elle respecte les horaires d’ouverture.

### Réponse de l’API

Étant donné une demande bien formée, un espace existant et un refus métier renvoyé par la validation
quand elle est envoyée à `POST /reservations`
alors l’API répond `409` avec un objet `{ code, message }` correspondant au refus.

Étant donné une demande valide et sans conflit
quand elle est envoyée à `POST /reservations`
alors l’API répond `201` avec la réservation confirmée.

Étant donné un corps de requête mal formé ou des champs qui ne respectent pas le schéma HTTP
quand il est envoyé à `POST /reservations`
alors l’API répond `400` avec `REQUETE_INVALIDE`, sans appeler la validation métier.

Étant donné une demande bien formée qui référence un espace inexistant
quand elle est envoyée à `POST /reservations`
alors l’API répond `404` avec `ESPACE_INCONNU`, sans appeler la validation métier.

## Questions tranchées

- En cas de dépassement de capacité, la demande entière est refusée (`CAPACITE_DEPASSEE`) ; le nombre de places demandé n’est jamais ajusté automatiquement.
- Pour un espace partagé, on compare les réservations confirmées à la demande sur chaque portion temporelle réellement commune ; la somme simultanée, et non le total des réservations qui se chevauchent à des moments distincts, doit rester au plus égale à la capacité.
- Seules les réservations au statut `confirmee` occupent l’espace. Les réservations `annulee` sont ignorées ; les statuts « en attente » et « expirée » n’existent pas dans le modèle et ne font donc pas partie de cette règle.
- Pour un espace privatif, tout chevauchement avec une réservation confirmée refuse la demande avec `CRENEAU_OCCUPE`, quel que soit le nombre de places demandé. Une réservation annulée ne bloque pas.
- Les intervalles sont semi-ouverts `[début, fin[` : une réservation qui finit à l’instant où l’autre commence n’est pas en conflit.
- Les règles métier sont évaluées par `verifierDemande`. Un refus métier porte l’un des codes `DUREE_INVALIDE`, `DANS_LE_PASSE`, `HORS_HORAIRES`, `PLACES_INVALIDES`, `CAPACITE_DEPASSEE` ou `CRENEAU_OCCUPE` et un message explicatif ; l’API le renvoie avec HTTP `409`.
- Correction d’hypothèse : « toute demande refusée donne HTTP 409 » était trop large. Les erreurs de schéma HTTP sont rejetées en amont avec `400 REQUETE_INVALIDE`, et un identifiant d’espace inconnu donne `404 ESPACE_INCONNU`. Ces réponses ne sont pas des verdicts de conflit métier. Les valeurs de places non entières sont ainsi rejetées par le schéma HTTP ; `PLACES_INVALIDES` couvre notamment les quantités entières inférieures à 1 ou supérieures à la capacité lorsqu’elles atteignent le domaine.
