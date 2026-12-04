import {
  memeIntervalleAttente,
  selectionnerPromotionsAttente,
  type Demande,
  type EntreeAttente,
  type Espace,
  type Instant,
  type Reservation,
  trouverEspace,
  versMs,
} from '@escale/domain';
import type { Contexte } from './contexte';

export function reservationsEffectives(ctx: Contexte): Reservation[] {
  return [...ctx.magasin.reservations, ...ctx.magasin.reservationsTemporaires];
}

export function libererHoldAttente(ctx: Contexte, entree: EntreeAttente): void {
  if (!entree.reservationId) return;
  ctx.magasin.reservationsTemporaires = ctx.magasin.reservationsTemporaires.filter(
    (reservation) => reservation.id !== entree.reservationId,
  );
  delete entree.reservationId;
}

function memeFile(a: Pick<Demande, 'espaceId' | 'debut' | 'fin'>, b: Pick<Demande, 'espaceId' | 'debut' | 'fin'>): boolean {
  return a.espaceId === b.espaceId && memeIntervalleAttente(a, b);
}

export function promouvoirFileAttente(ctx: Contexte, demande: Demande, maintenant: Instant): void {
  const espace: Espace | undefined = trouverEspace(ctx.magasin.espaces, demande.espaceId);
  if (!espace) return;

  const file = ctx.magasin.attente.filter((entree) => memeFile(entree, demande));
  const promotions = selectionnerPromotionsAttente(espace, reservationsEffectives(ctx), file, maintenant);
  for (const promotion of promotions) {
    const entree = file.find((candidate) => candidate.id === promotion.id && candidate.statut === 'en_attente');
    if (!entree) continue;

    const hold: Reservation = {
      id: ctx.magasin.prochainId('hold'),
      espaceId: entree.espaceId,
      membreId: entree.membreId,
      debut: entree.debut,
      fin: entree.fin,
      places: entree.places,
      statut: 'confirmee',
    };
    entree.statut = 'promue';
    entree.expireLe = promotion.expireLe;
    entree.reservationId = hold.id;
    ctx.magasin.reservationsTemporaires.push(hold);
    ctx.magasin.notifications.push({
      a: entree.membreId,
      message: 'Une place est disponible. Confirmez votre réservation dans les 30 minutes.',
      le: maintenant,
    });
  }
}

export function reconcilierListeAttente(ctx: Contexte, maintenant: Instant = ctx.maintenant()): void {
  const expirees = ctx.magasin.attente
    .filter((entree) => entree.statut === 'promue' && entree.expireLe !== undefined && versMs(maintenant) >= versMs(entree.expireLe))
    .sort((a, b) => versMs(a.expireLe!) - versMs(b.expireLe!) || a.ordre - b.ordre);

  if (expirees.length === 0) return;

  const filesAReexaminer = new Map<string, EntreeAttente>();
  for (const entree of expirees) {
    entree.statut = 'expiree';
    libererHoldAttente(ctx, entree);
    const cle = `${entree.espaceId}\u0000${versMs(entree.debut)}\u0000${versMs(entree.fin)}`;
    if (!filesAReexaminer.has(cle)) filesAReexaminer.set(cle, entree);
  }

  for (const entree of filesAReexaminer.values()) promouvoirFileAttente(ctx, entree, maintenant);
}
