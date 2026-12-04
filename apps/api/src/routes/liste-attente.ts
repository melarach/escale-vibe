import {
  estInstantValide,
  memeIntervalleAttente,
  verifierInscriptionAttente,
  type Demande,
  type EntreeAttente,
  type Reservation,
  trouverEspace,
  versMs,
} from '@escale/domain';
import { z } from 'zod';
import type { Contexte } from '../contexte';
import { libererHoldAttente, promouvoirFileAttente, reservationsEffectives } from '../liste-attente';
import { type Routeur, erreur, json } from '../http';

const SchemaInscription = z.object({
  membreId: z.string().min(1),
  debut: z.string().refine(estInstantValide, 'instant ISO 8601 attendu'),
  fin: z.string().refine(estInstantValide, 'instant ISO 8601 attendu'),
  places: z.number().int(),
});

function memeFile(a: Pick<Demande, 'espaceId' | 'debut' | 'fin'>, b: Pick<Demande, 'espaceId' | 'debut' | 'fin'>): boolean {
  return a.espaceId === b.espaceId && memeIntervalleAttente(a, b);
}

function position(ctx: Contexte, entree: EntreeAttente): number | undefined {
  if (entree.statut !== 'en_attente') return undefined;
  const file = ctx.magasin.attente
    .filter((candidate) => candidate.statut === 'en_attente' && memeFile(candidate, entree))
    .sort((a, b) => a.ordre - b.ordre);
  return file.findIndex((candidate) => candidate.id === entree.id) + 1;
}

function erreurInscription(code: string, message: string) {
  return erreur(409, code, message);
}

export function routesListeAttente(r: Routeur, ctx: Contexte): void {
  r.route('POST', '/spaces/:id/waitlist', ({ params, corps }) => {
    const lu = SchemaInscription.safeParse(corps);
    if (!lu.success) return erreur(400, 'REQUETE_INVALIDE', lu.error.issues.map((i) => `${i.path.join('.')} : ${i.message}`).join(' ; '));

    const espace = trouverEspace(ctx.magasin.espaces, params.id);
    if (!espace) return erreur(404, 'ESPACE_INCONNU', `Aucun espace « ${params.id} ».`);

    const demande: Demande = { espaceId: espace.id, ...lu.data };
    const verdict = verifierInscriptionAttente(
      espace,
      reservationsEffectives(ctx),
      ctx.magasin.attente,
      demande,
      ctx.maintenant(),
    );
    if (!verdict.ok) return erreurInscription(verdict.code, verdict.message);

    const ordre = ctx.magasin.attente.reduce((maximum, entree) => Math.max(maximum, entree.ordre), 0) + 1;
    const entree: EntreeAttente = {
      id: ctx.magasin.prochainId('waitlist'),
      ...demande,
      ordre,
      statut: 'en_attente',
    };
    ctx.magasin.attente.push(entree);
    return json(201, { id: entree.id, position: position(ctx, entree), statut: entree.statut });
  });

  r.route('GET', '/waitlist/:id', ({ params }) => {
    const entree = ctx.magasin.attente.find((candidate) => candidate.id === params.id);
    if (!entree) return erreur(404, 'INSCRIPTION_INCONNUE', `Aucune inscription « ${params.id} ».`);
    return json(200, {
      id: entree.id,
      statut: entree.statut,
      ...(position(ctx, entree) !== undefined ? { position: position(ctx, entree) } : {}),
      ...(entree.statut === 'promue' && entree.expireLe ? { expireLe: entree.expireLe } : {}),
    });
  });

  r.route('DELETE', '/waitlist/:id', ({ params }) => {
    const entree = ctx.magasin.attente.find((candidate) => candidate.id === params.id);
    if (!entree) return erreur(404, 'INSCRIPTION_INCONNUE', `Aucune inscription « ${params.id} ».`);
    if (entree.statut !== 'en_attente' && entree.statut !== 'promue') {
      return erreur(409, 'INSCRIPTION_TERMINEE', 'Cette inscription est déjà terminée.');
    }

    libererHoldAttente(ctx, entree);
    entree.statut = 'annulee';
    delete entree.expireLe;
    promouvoirFileAttente(ctx, entree, ctx.maintenant());
    return { statut: 204 };
  });

  r.route('POST', '/waitlist/:id/confirm', ({ params }) => {
    const entree = ctx.magasin.attente.find((candidate) => candidate.id === params.id);
    if (!entree) return erreur(404, 'INSCRIPTION_INCONNUE', `Aucune inscription « ${params.id} ».`);
    if (entree.statut === 'confirmee') {
      return erreur(409, 'DEJA_CONFIRMEE', 'Cette inscription a déjà été confirmée.');
    }
    if (entree.statut === 'expiree') {
      return erreur(409, 'EXPIREE', 'Le délai de confirmation est écoulé.');
    }
    if (entree.statut === 'annulee') {
      return erreur(409, 'INSCRIPTION_TERMINEE', 'Cette inscription a été annulée.');
    }
    if (entree.statut === 'en_attente') {
      return erreur(409, 'NON_PROMUE', 'Cette inscription n’a pas encore été promue.');
    }

    const maintenant = ctx.maintenant();
    if (!entree.expireLe || versMs(maintenant) >= versMs(entree.expireLe)) {
      entree.statut = 'expiree';
      libererHoldAttente(ctx, entree);
      promouvoirFileAttente(ctx, entree, maintenant);
      return erreur(409, 'EXPIREE', 'Le délai de confirmation est écoulé.');
    }

    const hold: Reservation | undefined = ctx.magasin.reservationsTemporaires.find(
      (reservation) => reservation.id === entree.reservationId,
    );
    if (!hold) {
      entree.statut = 'expiree';
      libererHoldAttente(ctx, entree);
      promouvoirFileAttente(ctx, entree, maintenant);
      return erreur(409, 'EXPIREE', 'La réservation temporaire n’est plus disponible.');
    }

    libererHoldAttente(ctx, entree);
    const reservation: Reservation = {
      id: ctx.magasin.prochainId('r'),
      espaceId: entree.espaceId,
      membreId: entree.membreId,
      debut: entree.debut,
      fin: entree.fin,
      places: entree.places,
      statut: 'confirmee',
    };
    ctx.magasin.reservations.push(reservation);
    entree.statut = 'confirmee';
    delete entree.expireLe;
    return json(201, reservation);
  });

  r.route('GET', '/members/:id/notifications', ({ params }) =>
    json(
      200,
      ctx.magasin.notifications
        .filter((notification) => notification.a === params.id)
        .map(({ message, le }) => ({ message, le })),
    ),
  );
}
