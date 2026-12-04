import { type Reservation, estInstantValide, partiesLocales, depuisMs, trouverEspace, verifierDemande, versMs } from '@escale/domain';
import { z } from 'zod';
import type { Contexte } from '../contexte';
import { promouvoirFileAttente, reservationsEffectives } from '../liste-attente';
import { type Routeur, erreur, json } from '../http';

const SchemaDemande = z.object({
  espaceId: z.string().min(1),
  membreId: z.string().min(1),
  debut: z.string().refine(estInstantValide, 'instant ISO 8601 attendu'),
  fin: z.string().refine(estInstantValide, 'instant ISO 8601 attendu'),
  places: z.number().int(),
});

function echapperTexteIcal(texte: string): string {
  return texte.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function horodatageIcal(instant: string): string {
  return depuisMs(versMs(instant)).slice(0, 19).replace(/[-:]/g, '') + 'Z';
}

function partieIcalLocale(instant: string, fuseau: string): string {
  const p = partiesLocales(instant, fuseau);
  return p.date.replace(/-/g, '') + 'T' + p.heure.replace(':', '') + '00';
}

export function routesReservations(r: Routeur, ctx: Contexte): void {
  r.route('POST', '/reservations', ({ corps }) => {
    const lu = SchemaDemande.safeParse(corps);
    if (!lu.success) return erreur(400, 'REQUETE_INVALIDE', lu.error.issues.map((i) => `${i.path.join('.')} : ${i.message}`).join(' ; '));
    const demande = lu.data;
    const espace = trouverEspace(ctx.magasin.espaces, demande.espaceId);
    if (!espace) return erreur(404, 'ESPACE_INCONNU', `Aucun espace « ${demande.espaceId} ».`);

    const existantes = reservationsEffectives(ctx).filter((x) => x.espaceId === espace.id);
    const verdict = verifierDemande(espace, existantes, demande, ctx.maintenant());
    if (!verdict.ok) return erreur(409, verdict.code, verdict.message);

    const reservation: Reservation = { id: ctx.magasin.prochainId('r'), ...demande, statut: 'confirmee' };
    ctx.magasin.reservations.push(reservation);
    return json(201, reservation);
  });

  r.route('GET', '/reservations/:id', ({ params }) => {
    const resa = ctx.magasin.reservations.find((x) => x.id === params.id);
    return resa ? json(200, resa) : erreur(404, 'RESERVATION_INCONNUE', `Aucune réservation « ${params.id} ».`);
  });

  /** Annulation : la réservation reste, avec le statut « annulee ». */
  r.route('DELETE', '/reservations/:id', ({ params }) => {
    const resa = ctx.magasin.reservations.find((x) => x.id === params.id);
    if (!resa) return erreur(404, 'RESERVATION_INCONNUE', `Aucune réservation « ${params.id} ».`);
    if (resa.statut === 'confirmee') {
      resa.statut = 'annulee';
      promouvoirFileAttente(ctx, resa, ctx.maintenant());
    }
    return { statut: 204 };
  });

  r.route('GET', '/members/:id/reservations', ({ params }) =>
    json(
      200,
      ctx.magasin.reservations.filter((x) => x.membreId === params.id),
    ),
  );

  r.route('GET', '/members/:id/reservations.ics', ({ params }) => {
    const dtstamp = horodatageIcal(ctx.maintenant());
    const lignes = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Escale//Reservations//FR'];

    for (const reservation of ctx.magasin.reservations) {
      if (reservation.membreId !== params.id || reservation.statut !== 'confirmee') continue;
      const espace = trouverEspace(ctx.magasin.espaces, reservation.espaceId);
      if (!espace) continue;

      lignes.push(
        'BEGIN:VEVENT',
        `UID:${reservation.id}@escale`,
        `DTSTAMP:${dtstamp}`,
        `SUMMARY:${echapperTexteIcal(espace.nom)}`,
        `DTSTART;TZID=${espace.fuseau}:${partieIcalLocale(reservation.debut, espace.fuseau)}`,
        `DTEND;TZID=${espace.fuseau}:${partieIcalLocale(reservation.fin, espace.fuseau)}`,
        'END:VEVENT',
      );
    }

    lignes.push('END:VCALENDAR');
    return { statut: 200, texte: lignes.join('\r\n') + '\r\n', type: 'text/calendar; charset=utf-8' };
  });
}