import { chevauche, estDateValide, jourSemaine, trouverEspace, versInstant, versMs, type Instant } from '@escale/domain';
import type { Contexte } from '../contexte';
import { reservationsEffectives } from '../liste-attente';
import { type Routeur, erreur, json } from '../http';

export function routesEspaces(r: Routeur, ctx: Contexte): void {
  r.route('GET', '/spaces', ({ query }) => {
    const type = query.get('type');
    const liste = ctx.magasin.espaces.filter((e) => !type || e.type === type);
    return json(200, liste);
  });

  r.route('GET', '/spaces/:id', ({ params }) => {
    const espace = trouverEspace(ctx.magasin.espaces, params.id);
    return espace ? json(200, espace) : erreur(404, 'ESPACE_INCONNU', `Aucun espace « ${params.id} ».`);
  });

  r.route('GET', '/spaces/:id/availability', ({ params, query }) => {
    const espace = trouverEspace(ctx.magasin.espaces, params.id);
    if (!espace) return erreur(404, 'ESPACE_INCONNU', `Aucun espace « ${params.id} ».`);

    const date = query.get('date');
    if (!estDateValide(date)) return erreur(400, 'DATE_INVALIDE', 'Une date valide au format AAAA-MM-JJ est requise.');

    const jour = jourSemaine(date);
    const creneaux: { debut: Instant; fin: Instant; heure: string; placesLibres: number }[] = [];
    if (espace.ouverture.jours.includes(jour)) {
      const [debutHeure, debutMinute] = espace.ouverture.debut.split(':').map(Number);
      const [finHeure, finMinute] = espace.ouverture.fin.split(':').map(Number);
      const debutMinutes = debutHeure * 60 + debutMinute;
      const finMinutes = finHeure * 60 + finMinute;

      for (let minutes = debutMinutes; minutes + 60 <= finMinutes; minutes += 60) {
        const heure = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
        const heureFin = `${String(Math.floor((minutes + 60) / 60)).padStart(2, '0')}:${String((minutes + 60) % 60).padStart(2, '0')}`;
        const debut = versInstant(date, heure, espace.fuseau);
        const fin = versInstant(date, heureFin, espace.fuseau);
        const chevauchantes = reservationsEffectives(ctx).filter(
          (reservation) =>
            reservation.espaceId === espace.id &&
            reservation.statut === 'confirmee' &&
            chevauche({ debut, fin }, reservation),
        );
        const pointsAVerifier = [
          versMs(debut),
          ...chevauchantes
            .map((reservation) => versMs(reservation.debut))
            .filter((debutReservation) => debutReservation > versMs(debut) && debutReservation < versMs(fin)),
        ];
        const placesOccupees = Math.max(
          ...pointsAVerifier.map((point) =>
            chevauchantes.reduce(
              (total, reservation) =>
                versMs(reservation.debut) <= point && point < versMs(reservation.fin)
                  ? total + reservation.places
                  : total,
              0,
            ),
          ),
        );
        const placesLibres = espace.partage
          ? Math.max(0, espace.capacite - placesOccupees)
          : chevauchantes.length === 0
            ? espace.capacite
            : 0;
        creneaux.push({ debut, fin, heure, placesLibres });
      }
    }

    return json(200, { espaceId: espace.id, date, fuseau: espace.fuseau, creneaux });
  });
}
