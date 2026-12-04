import { ajouterMinutes, versMs, type Instant } from './time';
import type { Demande, Espace, Reservation, Verdict } from './types';
import { verifierDemande } from './reservations/conflits';
import { chevauche } from './reservations/chevauchement';

export type StatutAttente = 'en_attente' | 'promue' | 'confirmee' | 'expiree' | 'annulee';

export interface EntreeAttente extends Demande {
  id: string;
  ordre: number;
  statut: StatutAttente;
  expireLe?: Instant;
  reservationId?: string;
}

export interface PromotionAttente {
  id: string;
  expireLe: Instant;
}

export type VerdictInscriptionAttente =
  | { ok: true }
  | { ok: false; code: string; message: string };

export function memeIntervalleAttente(a: Pick<Demande, 'debut' | 'fin'>, b: Pick<Demande, 'debut' | 'fin'>): boolean {
  return versMs(a.debut) === versMs(b.debut) && versMs(a.fin) === versMs(b.fin);
}

function refus(code: string, message: string): VerdictInscriptionAttente {
  return { ok: false, code, message };
}

export function verifierInscriptionAttente(
  espace: Espace,
  reservations: Reservation[],
  file: EntreeAttente[],
  demande: Demande,
  maintenant: Instant,
): VerdictInscriptionAttente {
  const doublon = file.some(
    (entree) =>
      (entree.statut === 'en_attente' || entree.statut === 'promue') &&
      entree.membreId === demande.membreId &&
      entree.espaceId === demande.espaceId &&
      memeIntervalleAttente(entree, demande),
  );
  if (doublon) return refus('DEJA_INSCRIT', 'Ce membre est déjà inscrit sur cette file.');

  const conflitMembre = reservations.some(
    (reservation) =>
      reservation.statut === 'confirmee' &&
      reservation.membreId === demande.membreId &&
      chevauche(demande, reservation),
  );
  if (conflitMembre) return refus('CONFLIT_MEMBRE', 'Ce membre a déjà une réservation sur un intervalle qui chevauche la demande.');

  const verdict: Verdict = verifierDemande(espace, reservations, demande, maintenant);
  if (verdict.ok) return refus('CRENEAU_DISPONIBLE', 'Ce créneau est disponible ; veuillez réserver normalement.');
  if (verdict.code === 'CAPACITE_DEPASSEE' || verdict.code === 'CRENEAU_OCCUPE') return { ok: true };
  return refus(verdict.code, verdict.message);
}

export function selectionnerPromotionsAttente(
  espace: Espace,
  reservations: Reservation[],
  file: EntreeAttente[],
  maintenant: Instant,
): PromotionAttente[] {
  const enAttente = file.filter((entree) => entree.statut === 'en_attente').sort((a, b) => a.ordre - b.ordre);
  const premiere = enAttente[0];
  if (!premiere) return [];

  const queue = enAttente.filter((entree) => entree.espaceId === premiere.espaceId && memeIntervalleAttente(entree, premiere));
  const simulation = reservations.slice();
  const promotions: PromotionAttente[] = [];

  for (const entree of queue) {
    const conflitMembre = simulation.some(
      (reservation) =>
        reservation.statut === 'confirmee' &&
        reservation.membreId === entree.membreId &&
        chevauche(entree, reservation),
    );
    if (conflitMembre) break;

    const verdict = verifierDemande(espace, simulation, entree, maintenant);
    if (!verdict.ok) break;

    promotions.push({ id: entree.id, expireLe: ajouterMinutes(maintenant, 30) });
    simulation.push({
      id: `hold-${entree.id}`,
      espaceId: entree.espaceId,
      membreId: entree.membreId,
      debut: entree.debut,
      fin: entree.fin,
      places: entree.places,
      statut: 'confirmee',
    });
  }

  return promotions;
}
