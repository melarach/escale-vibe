import { describe, expect, it } from 'vitest';
import { CATALOGUE } from './espaces';
import { versInstant } from './time';
import { calculerPrix } from './tarifs';

describe('tarif heures creuses', () => {
  const rhone = CATALOGUE.find((espace) => espace.id === 'rhone')!;

  it('applique 30 % de remise si la réservation commence avant 09:00 locale', () => {
    const debut = versInstant('2026-12-07', '08:00', rhone.fuseau);
    const fin = versInstant('2026-12-07', '09:00', rhone.fuseau);

    expect(calculerPrix(rhone, debut, fin)).toBe(1680);
  });

  it('facture au tarif normal une réservation qui commence à 09:00', () => {
    const debut = versInstant('2026-12-07', '09:00', rhone.fuseau);
    const fin = versInstant('2026-12-07', '10:00', rhone.fuseau);

    expect(calculerPrix(rhone, debut, fin)).toBe(2400);
  });

  it('applique la remise à toute la réservation si elle commence avant 09:00', () => {
    const debut = versInstant('2026-12-07', '08:30', rhone.fuseau);
    const fin = versInstant('2026-12-07', '09:30', rhone.fuseau);

    expect(calculerPrix(rhone, debut, fin)).toBe(1680);
  });

  it('utilise le fuseau local de l’espace, y compris à Montréal', () => {
    const plateau = CATALOGUE.find((espace) => espace.id === 'plateau')!;
    const debut = versInstant('2026-12-07', '08:00', plateau.fuseau);
    const fin = versInstant('2026-12-07', '09:00', plateau.fuseau);

    expect(calculerPrix(plateau, debut, fin)).toBe(1400);
  });

  it('applique le tarif remisé à chaque place d’un espace partagé', () => {
    const debut = versInstant('2026-12-07', '08:00', rhone.fuseau);
    const fin = versInstant('2026-12-07', '09:00', rhone.fuseau);

    expect(calculerPrix(rhone, debut, fin, 3)).toBe(5040);
  });
});
