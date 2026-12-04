import { describe, expect, it } from 'vitest';
import { CATALOGUE } from './espaces';
import { ajouterMinutes, versInstant, type Instant } from './time';
import type { Demande, Reservation } from './types';
import { selectionnerPromotionsAttente, verifierInscriptionAttente, type EntreeAttente } from './liste-attente';

const rhone = CATALOGUE.find((espace) => espace.id === 'rhone')!;
const maintenant: Instant = '2026-12-06T09:00:00.000Z';

function demande(membreId: string, places = 1, debut = '10:00', fin = '11:00'): Demande {
  return {
    espaceId: rhone.id,
    membreId,
    debut: versInstant('2026-12-07', debut, rhone.fuseau),
    fin: versInstant('2026-12-07', fin, rhone.fuseau),
    places,
  };
}

function reservation(membreId: string, places: number): Reservation {
  return {
    id: `r-${membreId}`,
    ...demande(membreId, places),
    statut: 'confirmee',
  };
}

function entree(id: string, membreId: string, places: number, ordre: number, statut: EntreeAttente['statut'] = 'en_attente'): EntreeAttente {
  return { id, ...demande(membreId, places), ordre, statut };
}

describe('verifierInscriptionAttente', () => {
  it('refuse la liste si la demande complète est disponible', () => {
    expect(verifierInscriptionAttente(rhone, [], [], demande('m-ana'), maintenant)).toMatchObject({
      ok: false,
      code: 'CRENEAU_DISPONIBLE',
    });
  });

  it('accepte une demande entière en attente même si une partie seulement de sa capacité est libre', () => {
    const unePlaceLibre = [reservation('m-occupe', 7)];
    expect(verifierInscriptionAttente(rhone, unePlaceLibre, [], demande('m-ana', 2), maintenant)).toEqual({ ok: true });
  });

  it('refuse le doublon actif avant les autres vérifications', () => {
    const file = [entree('w-ana', 'm-ana', 1, 1)];
    expect(verifierInscriptionAttente(rhone, [], file, demande('m-ana'), maintenant)).toMatchObject({
      ok: false,
      code: 'DEJA_INSCRIT',
    });
  });

  it('refuse un conflit du même membre avec une réservation confirmée', () => {
    expect(verifierInscriptionAttente(rhone, [reservation('m-ana', 1)], [], demande('m-ana'), maintenant)).toMatchObject({
      ok: false,
      code: 'CONFLIT_MEMBRE',
    });
  });

  it('ne transforme pas une autre erreur de validation du domaine en inscription en attente', () => {
    expect(verifierInscriptionAttente(rhone, [], [], demande('m-ana', 9), maintenant)).toMatchObject({
      ok: false,
      code: 'PLACES_INVALIDES',
    });
  });
});

describe('selectionnerPromotionsAttente', () => {
  it('bloque toute la file si la première demande ne tient pas, sans sauter au suivant', () => {
    const file = [entree('w-grand', 'm-grand', 3, 1), entree('w-petit', 'm-petit', 1, 2)];
    const deuxPlacesLibres = [reservation('m-occupe', 6)];

    expect(selectionnerPromotionsAttente(rhone, deuxPlacesLibres, file, maintenant)).toEqual([]);
  });

  it('promeut dans l’ordre les demandes complètes qui tiennent dans la capacité restante', () => {
    const file = [entree('w-ana', 'm-ana', 1, 1), entree('w-bao', 'm-bao', 1, 2), entree('w-cyd', 'm-cyd', 1, 3)];
    const deuxPlacesLibres = [reservation('m-occupe', 6)];

    const promotions = selectionnerPromotionsAttente(rhone, deuxPlacesLibres, file, maintenant);

    expect(promotions.map((promotion) => promotion.id)).toEqual(['w-ana', 'w-bao']);
    expect(promotions.map((promotion) => promotion.expireLe)).toEqual([
      ajouterMinutes(maintenant, 30),
      ajouterMinutes(maintenant, 30),
    ]);
  });

  it('ne partage ni ordre ni capacité entre deux intervalles exacts différents', () => {
    const file = [entree('w-ana', 'm-ana', 1, 1), entree('w-bao', 'm-bao', 1, 2)];
    const autreIntervalle = { ...file[1], debut: versInstant('2026-12-07', '11:00', rhone.fuseau), fin: versInstant('2026-12-07', '12:00', rhone.fuseau) };
    const unePlaceLibre = [reservation('m-occupe', 7)];

    expect(selectionnerPromotionsAttente(rhone, unePlaceLibre, [file[0], autreIntervalle], maintenant).map((promotion) => promotion.id)).toEqual([
      'w-ana',
    ]);
  });

  it('inclut les réservations temporaires dans la capacité à promouvoir', () => {
    const file = [entree('w-bao', 'm-bao', 1, 1)];
    const reservationsEtPlaceReservee = [
      reservation('m-occupe', 6),
      { ...reservation('m-ana', 2), id: 'temp-ana' },
    ];

    expect(selectionnerPromotionsAttente(rhone, reservationsEtPlaceReservee, file, maintenant)).toEqual([]);
  });
});
