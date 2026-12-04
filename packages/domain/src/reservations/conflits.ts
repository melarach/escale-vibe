import type { Demande, Espace, Reservation, Verdict } from '../types';
import { partiesLocales, versMs, type Instant } from '../time';
import { chevauche } from './chevauchement';

function refuser(code: Extract<Verdict, { ok: false }>['code'], message: string): Verdict {
  return { ok: false, code, message };
}

export function verifierDemande(espace: Espace, existantes: Reservation[], demande: Demande, maintenant: Instant): Verdict {
  const debutMs = versMs(demande.debut);
  const finMs = versMs(demande.fin);
  if (finMs <= debutMs) {
    return refuser('DUREE_INVALIDE', 'La fin de la réservation doit être postérieure à son début.');
  }
  if (debutMs < versMs(maintenant)) {
    return refuser('DANS_LE_PASSE', 'Le début de la réservation ne peut pas être dans le passé.');
  }

  if (!Number.isInteger(demande.places) || demande.places < 1 || demande.places > espace.capacite) {
    return refuser('PLACES_INVALIDES', `Le nombre de places doit être un entier entre 1 et ${espace.capacite}.`);
  }

  const debutLocal = partiesLocales(demande.debut, espace.fuseau);
  const finLocal = partiesLocales(demande.fin, espace.fuseau);
  const [ouvertureHeure, ouvertureMinute] = espace.ouverture.debut.split(':').map(Number);
  const [fermetureHeure, fermetureMinute] = espace.ouverture.fin.split(':').map(Number);
  const ouvertureMinutes = ouvertureHeure * 60 + ouvertureMinute;
  const fermetureMinutes = fermetureHeure * 60 + fermetureMinute;
  if (
    debutLocal.date !== finLocal.date ||
    !espace.ouverture.jours.includes(debutLocal.jourSemaine) ||
    debutLocal.minutesDuJour < ouvertureMinutes ||
    finLocal.minutesDuJour > fermetureMinutes
  ) {
    return refuser('HORS_HORAIRES', 'La réservation doit se dérouler pendant les horaires d’ouverture de l’espace.');
  }

  const chevauchantes = existantes.filter(
    (reservation) =>
      reservation.espaceId === espace.id &&
      reservation.statut === 'confirmee' &&
      chevauche(demande, reservation),
  );
  if (!espace.partage && chevauchantes.length > 0) {
    return refuser('CRENEAU_OCCUPE', 'Cet espace privatif est déjà réservé sur ce créneau.');
  }

  if (espace.partage) {
    const pointsAVerifier = [
      debutMs,
      ...chevauchantes
        .map((reservation) => versMs(reservation.debut))
        .filter((debut) => debut > debutMs && debut < finMs),
    ];
    for (const point of pointsAVerifier) {
      const placesOccupees = chevauchantes.reduce(
        (total, reservation) =>
          versMs(reservation.debut) <= point && point < versMs(reservation.fin)
            ? total + reservation.places
            : total,
        demande.places,
      );
      if (placesOccupees > espace.capacite) {
        return refuser('CAPACITE_DEPASSEE', 'La capacité de l’espace serait dépassée sur une partie de ce créneau.');
      }
    }
  }

  return { ok: true };
}
