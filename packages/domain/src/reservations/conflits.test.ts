import { describe, expect, it } from 'vitest';
import { CATALOGUE } from '../espaces';
import { versInstant, type Instant } from '../time';
import type { Demande, Espace, Reservation } from '../types';
import { verifierDemande } from './conflits';

const rhone = CATALOGUE.find((espace) => espace.id === 'rhone')!;
const saone = CATALOGUE.find((espace) => espace.id === 'saone')!;
const lundi = '2026-12-07';
const maintenant: Instant = '2026-12-06T09:00:00.000Z';

function demande(espace: Espace, debut: string, fin: string, places = 1, date = lundi): Demande {
  return {
    espaceId: espace.id,
    membreId: 'm-test',
    debut: versInstant(date, debut, espace.fuseau),
    fin: versInstant(date, fin, espace.fuseau),
    places,
  };
}

function reservation(
  espace: Espace,
  debut: string,
  fin: string,
  places = 1,
  statut: Reservation['statut'] = 'confirmee',
  date = lundi,
): Reservation {
  return {
    id: 'r-test',
    espaceId: espace.id,
    membreId: 'm-existing',
    debut: versInstant(date, debut, espace.fuseau),
    fin: versInstant(date, fin, espace.fuseau),
    places,
    statut,
  };
}

describe('verifierDemande', () => {
  it('refuse la demande entière si la capacité partagée est dépassée sur un chevauchement', () => {
    const existantes = [reservation(rhone, '09:00', '10:00', 6)];

    const refuse = verifierDemande(rhone, existantes, demande(rhone, '09:30', '11:00', 4), maintenant);
    expect(refuse).toMatchObject({ ok: false, code: 'CAPACITE_DEPASSEE' });
    if (!refuse.ok) expect(refuse.message.length).toBeGreaterThan(10);

    expect(verifierDemande(rhone, existantes, demande(rhone, '09:30', '11:00', 2), maintenant)).toEqual({ ok: true });
  });

  it('compte seulement les réservations simultanées, pas les réservations successives', () => {
    const existantes = [
      reservation(rhone, '09:00', '10:00', 5),
      reservation(rhone, '10:00', '11:00', 5),
    ];

    expect(verifierDemande(rhone, existantes, demande(rhone, '09:00', '11:00', 3), maintenant)).toEqual({ ok: true });
    expect(verifierDemande(rhone, existantes, demande(rhone, '09:00', '11:00', 4), maintenant)).toMatchObject({
      ok: false,
      code: 'CAPACITE_DEPASSEE',
    });
  });

  it('traite les intervalles comme semi-ouverts pour un espace privatif', () => {
    const existantes = [reservation(saone, '09:00', '10:00')];

    expect(verifierDemande(saone, existantes, demande(saone, '10:00', '11:00'), maintenant)).toEqual({ ok: true });
    expect(verifierDemande(saone, existantes, demande(saone, '09:30', '10:30'), maintenant)).toMatchObject({
      ok: false,
      code: 'CRENEAU_OCCUPE',
    });
  });

  it('ignore les réservations annulées pour un espace partagé comme privatif', () => {
    const annulee = reservation(saone, '09:00', '12:00', 1, 'annulee');
    const confirmee = { ...annulee, statut: 'confirmee' as const };
    const demandePartagee = demande(rhone, '09:30', '10:30', 8);
    const annuleePartagee = { ...annulee, espaceId: rhone.id, places: 8 };
    const confirmeePartagee = { ...annuleePartagee, statut: 'confirmee' as const };

    expect(verifierDemande(saone, [confirmee], demande(saone, '09:30', '10:30'), maintenant)).toMatchObject({
      ok: false,
      code: 'CRENEAU_OCCUPE',
    });
    expect(verifierDemande(saone, [annulee], demande(saone, '09:30', '10:30'), maintenant)).toEqual({ ok: true });
    expect(verifierDemande(rhone, [confirmeePartagee], demandePartagee, maintenant)).toMatchObject({
      ok: false,
      code: 'CAPACITE_DEPASSEE',
    });
    expect(verifierDemande(rhone, [annuleePartagee], demandePartagee, maintenant)).toEqual({ ok: true });
  });

  it('refuse une durée nulle ou négative', () => {
    expect(verifierDemande(rhone, [], demande(rhone, '10:00', '10:00'), maintenant)).toMatchObject({
      ok: false,
      code: 'DUREE_INVALIDE',
    });
    expect(verifierDemande(rhone, [], demande(rhone, '11:00', '10:00'), maintenant)).toMatchObject({
      ok: false,
      code: 'DUREE_INVALIDE',
    });
  });

  it('refuse une demande qui commence avant maintenant', () => {
    const passe = demande(rhone, '09:00', '10:00', 1, '2026-12-04');
    expect(verifierDemande(rhone, [], passe, maintenant)).toMatchObject({ ok: false, code: 'DANS_LE_PASSE' });
  });

  it('applique les horaires et jours d’ouverture dans le fuseau de l’espace', () => {
    expect(verifierDemande(rhone, [], demande(rhone, '07:00', '09:00'), maintenant)).toMatchObject({
      ok: false,
      code: 'HORS_HORAIRES',
    });
    expect(verifierDemande(rhone, [], demande(rhone, '19:00', '20:30'), maintenant)).toMatchObject({
      ok: false,
      code: 'HORS_HORAIRES',
    });
    expect(verifierDemande(rhone, [], demande(rhone, '10:00', '11:00', 1, '2026-12-12'), maintenant)).toMatchObject({
      ok: false,
      code: 'HORS_HORAIRES',
    });
    expect(verifierDemande(rhone, [], demande(rhone, '08:00', '20:00'), maintenant)).toEqual({ ok: true });
  });

  it('valide les places entre 1 et la capacité, entières', () => {
    for (const places of [0, -1, 9, 1.5]) {
      expect(verifierDemande(rhone, [], demande(rhone, '09:00', '10:00', places), maintenant)).toMatchObject({
        ok: false,
        code: 'PLACES_INVALIDES',
      });
    }
    expect(verifierDemande(saone, [], demande(saone, '09:00', '10:00', 5), maintenant)).toMatchObject({
      ok: false,
      code: 'PLACES_INVALIDES',
    });
  });

  it('n’applique pas les horaires d’un autre fuseau que celui de l’espace', () => {
    const plateau = CATALOGUE.find((espace) => espace.id === 'plateau')!;

    expect(verifierDemande(plateau, [], demande(plateau, '07:00', '08:00'), maintenant)).toMatchObject({
      ok: false,
      code: 'HORS_HORAIRES',
    });
    expect(verifierDemande(plateau, [], demande(plateau, '08:00', '09:00'), maintenant)).toEqual({ ok: true });
  });
});
