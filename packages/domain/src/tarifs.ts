import type { Espace } from './types';
import { type Instant, minutesEntre, partiesLocales } from './time';

const FIN_HEURES_CREUSES_MINUTES = 9 * 60;
const COEFFICIENT_REMISE_HEURES_CREUSES = 0.7;

/** Prix d'une réservation en centimes : tarif horaire au prorata, arrondi au centime. */
export function calculerPrix(espace: Espace, debut: Instant, fin: Instant, places = 1): number {
  const minutes = minutesEntre(debut, fin);
  const parPlace = Math.round((espace.tarifHoraireCentimes * minutes) / 60);
  const heureLocaleDebut = partiesLocales(debut, espace.fuseau).minutesDuJour;
  const prixParPlace = heureLocaleDebut < FIN_HEURES_CREUSES_MINUTES
    ? Math.round(parPlace * COEFFICIENT_REMISE_HEURES_CREUSES)
    : parPlace;
  return espace.partage ? prixParPlace * places : prixParPlace;
}

/** « 24,00 € » */
export const formaterEuros = (centimes: number): string => `${(centimes / 100).toFixed(2).replace('.', ',')} €`;
