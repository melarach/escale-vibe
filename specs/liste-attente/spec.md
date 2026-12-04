# Règle métier : liste d'attente

## Contexte

Une liste d'attente concerne un espace et un intervalle exact, défini par ses
instants de début et de fin. Elle permet de demander une réservation complète
quand le domaine ne peut pas l'accepter faute de capacité. Les files sont
indépendantes pour chaque couple espace/intervalle. Une promotion constitue une
réservation temporaire exclusive au membre, avant confirmation.

## Critères

Étant donné un espace et un intervalle sur lequel la demande complète tient
dans la capacité
quand un membre demande à rejoindre la liste d'attente
alors la demande est refusée avec `CRENEAU_DISPONIBLE` et n'est pas ajoutée.

Étant donné un espace et un intervalle sur lequel la demande complète ne tient
pas dans la capacité
quand un membre demande à rejoindre la liste d'attente avec une ou plusieurs
places
alors toute sa demande est inscrite dans la file, sans inscription partielle
ni réduction du nombre de places.

Étant donné plusieurs entrées en attente pour le même espace et les mêmes
instants de début et de fin
quand l'une d'elles est promue ou supprimée
alors les demandes sont considérées en ordre d'arrivée strict, leur position
étant calculée uniquement parmi les entrées `en_attente` de cette file.

Étant donné que la première entrée en attente ne tient pas dans la capacité
disponible
quand une réservation libère de la capacité
alors aucune entrée suivante de cette même file ne la dépasse, même si une
demande suivante plus petite pourrait tenir.

Étant donné des entrées en attente sur des intervalles différents
quand une annulation ou une expiration rend de la capacité disponible
alors seule la file correspondant au même espace et aux mêmes instants exacts
est concernée par cette libération.

Étant donné qu'un membre a déjà une entrée active pour le même espace et le
même intervalle exact
quand ce membre tente de s'y inscrire à nouveau
alors l'inscription est refusée avec `DEJA_INSCRIT`.

Étant donné qu'un membre possède une réservation confirmée ou un hold promu
temporaire qui chevauche le créneau demandé, quel que soit l'espace
quand ce membre tente de rejoindre la liste d'attente
alors l'inscription est refusée avec `CONFLIT_MEMBRE`.

Étant donné une entrée en attente
quand elle est supprimée
alors elle devient `annulee`, n'a plus de position et les positions des autres
entrées en attente sont recalculées ; si elle était la tête qui bloquait une
file alors le nouveau premier peut être promu s'il tient dans la capacité déjà
disponible.

Étant donné une entrée promue qui détient une place temporairement réservée
quand elle est supprimée
alors elle devient `annulee`, sa réservation temporaire entière est libérée et
les demandes suivantes de sa file sont examinées en ordre FIFO.

Étant donné une annulation de réservation qui libère de la capacité
quand la première demande en attente de la file correspondante tient dans la
capacité réellement disponible pour tout son intervalle
alors elle passe à `promue`, obtient une réservation temporaire pour toutes
ses places et une échéance égale à l'instant de promotion plus 30 minutes.

Étant donné plusieurs demandes successives qui tiennent chacune dans la
capacité effectivement restante
quand une réservation est annulée ou qu'une promotion expire
alors elles sont promues en ordre d'arrivée jusqu'à la première demande qui ne
tient plus, sans dépasser la capacité.

Étant donné une entrée promue dont l'échéance est `expireLe`
quand sa confirmation est demandée à un instant strictement antérieur à
`expireLe`
alors la réservation temporaire est convertie en réservation confirmée et
l'entrée passe à `confirmee`.

Étant donné une entrée promue dont l'échéance est `expireLe`
quand une requête API est traitée à `expireLe` ou après
alors l'entrée passe à `expiree`, sa réservation temporaire est libérée et la
file promeut les suivantes si elles tiennent ; une confirmation à cet instant
est refusée avec `EXPIREE`.

Étant donné une entrée encore `en_attente`
quand sa confirmation est demandée
alors elle reste en attente et la requête est refusée avec `NON_PROMUE`.

Étant donné un membre qui rejoint une file depuis l'interface quand le créneau
est complet
quand une place lui est promue puis qu'il confirme avant l'échéance
alors l'interface lui indique que son inscription est confirmée.

## Questions à trancher

- Une demande peut-elle être partiellement inscrite ? — Décision : non. Le
  nombre demandé est conservé intégralement ; seule une demande complète peut
  être promue.
- Qu'est-ce qu'un créneau identique ? — Décision : le même identifiant d'espace
  et les mêmes instants de début et de fin. Les instants ISO avec des décalages
  différents mais représentant les mêmes moments sont équivalents, comparés
  par les helpers de `packages/domain/src/time.ts`.
- La file est-elle FIFO stricte ou peut-elle sauter une demande trop grande ?
  — Décision : FIFO stricte à l'intérieur de chaque couple espace/intervalle ;
  la première demande qui ne tient pas bloque les suivantes de cette file.
- Que signifie un conflit de membre ? — Décision : une réservation confirmée
  ou un hold temporaire de promotion qui chevauche la demande, dans n'importe
  quel espace, interdit l'inscription. Un hold constitue une réservation
  exclusive même avant sa confirmation. Une réservation annulée ne crée pas de
  conflit. Une entrée active identique est détectée d'abord comme doublon
  (`DEJA_INSCRIT`).
- Quel est le délai de confirmation ? — Décision : 30 minutes exactement à
  partir de la promotion. L'instant `expireLe` est exclu : une confirmation à
  cet instant échoue.
- Peut-on annuler une entrée promue ? — Décision : oui ; DELETE la marque
  `annulee`, libère sa réservation temporaire entière et relance sa file.
  La suppression de n'importe quelle tête réévalue la file : si une capacité
  est déjà libre, le nouveau premier est promu lorsqu'il tient ; une demande
  plus petite ne saute jamais une tête active. DELETE d'une entrée terminée
  échoue avec `INSCRIPTION_TERMINEE`.
- Quand l'expiration est-elle traitée ? — Décision : paresseusement, au début
  de chaque requête API, sans timer ni worker. Les échéances atteintes sont
  réconciliées avant le traitement de la requête courante.
- Que se passe-t-il pour un identifiant inconnu ? — Décision : GET, DELETE et
  confirmation répondent 404 `INSCRIPTION_INCONNUE`.
- Quand peut-on s'inscrire ? — Décision : uniquement si la demande entière
  est refusée par le domaine pour `CAPACITE_DEPASSEE` ou `CRENEAU_OCCUPE`.
  Si elle tient, répondre `CRENEAU_DISPONIBLE`. Les autres refus métier
  (`DUREE_INVALIDE`, `DANS_LE_PASSE`, `HORS_HORAIRES`, `PLACES_INVALIDES`)
  restent des refus et ne créent pas d'entrée.
- Quelle capacité une promotion réserve-t-elle ? — Décision : toutes les
  places demandées pendant tout l'intervalle. Ces réservations temporaires
  comptent dans les vérifications de capacité de nouvelles réservations et
  des autres promotions ; elles constituent également un conflit membre pour
  toute nouvelle file chevauchante, même dans un autre espace. Elles sont
  retirées lors de confirmation, annulation ou expiration.
- Comment éviter une promotion répétée après annulation ? — Décision : une
  réservation est promue seulement lors de son passage de `confirmee` à
  `annulee`; un DELETE répété reste 204 sans libération ni promotion
  supplémentaires.

## Codes et erreurs

- `CRENEAU_DISPONIBLE` (409) : la demande entière est déjà acceptable ; inviter
  à réserver normalement.
- `DEJA_INSCRIT` (409) : le membre possède déjà une entrée active dans cette
  file exacte.
- `CONFLIT_MEMBRE` (409) : le membre a une réservation confirmée ou un hold
  temporaire chevauchant.
- `NON_PROMUE` (409) : confirmation d'une entrée encore en attente, conformément
  au code attendu par le contrat API d'acceptance.
- `EXPIREE` (409) : confirmation d'une promotion à son échéance ou après.
- `INSCRIPTION_INCONNUE` (404) : identifiant absent pour GET, DELETE ou
  confirmation.
- `INSCRIPTION_TERMINEE` (409) : suppression d'une entrée déjà annulée,
  expirée ou confirmée. Une entrée confirmée se gère par les routes de
  réservation.
- `DEJA_CONFIRMEE` (409) : nouvelle confirmation d'une entrée déjà confirmée.
- `ESPACE_INCONNU` (404) : espace absent à l'inscription.
- `REQUETE_INVALIDE` (400) : corps de demande mal formé.
- `DUREE_INVALIDE`, `DANS_LE_PASSE`, `HORS_HORAIRES`, `PLACES_INVALIDES`
  (409) : validations métier existantes rejetées par le domaine ; elles ne
  créent pas d'entrée.
- `CAPACITE_DEPASSEE` et `CRENEAU_OCCUPE` ne sont pas des erreurs
  d'inscription : ils indiquent que la demande complète peut rejoindre la file.
