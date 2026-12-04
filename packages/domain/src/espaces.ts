import type { Espace, Reservation } from './types';
import { type Instant, demain, versInstant } from './time';

const SEMAINE = [1, 2, 3, 4, 5];

export const CATALOGUE: Espace[] = [
  {
    id: 'rhone',
    nom: 'Salle Rhône',
    type: 'salle',
    capacite: 8,
    partage: true,
    fuseau: 'Europe/Paris',
    ouverture: { jours: SEMAINE, debut: '08:00', fin: '20:00' },
    tarifHoraireCentimes: 2400,
  },
  {
    id: 'saone',
    nom: 'Bureau Saône',
    type: 'bureau',
    capacite: 4,
    partage: false,
    fuseau: 'Europe/Paris',
    ouverture: { jours: [1, 2, 3, 4, 5, 6], debut: '08:00', fin: '20:00' },
    tarifHoraireCentimes: 3200,
  },
  {
    id: 'confluence',
    nom: 'Open space Confluence',
    type: 'poste',
    capacite: 20,
    partage: true,
    fuseau: 'Europe/Paris',
    ouverture: { jours: SEMAINE, debut: '07:00', fin: '21:00' },
    tarifHoraireCentimes: 600,
  },
  {
    id: 'croix-rousse',
    nom: 'Salle Croix-Rousse, 2e étage',
    type: 'salle',
    capacite: 12,
    partage: false,
    fuseau: 'Europe/Paris',
    ouverture: { jours: SEMAINE, debut: '08:30', fin: '19:00' },
    tarifHoraireCentimes: 4500,
  },
  {
    id: 'plateau',
    nom: 'Escale Montréal · Plateau',
    type: 'salle',
    capacite: 6,
    partage: true,
    fuseau: 'America/Toronto',
    ouverture: { jours: SEMAINE, debut: '08:00', fin: '18:00' },
    tarifHoraireCentimes: 2000,
  },
];

export const trouverEspace = (espaces: Espace[], id: string): Espace | undefined => espaces.find((e) => e.id === id);

/** Données de démonstration : des réservations pour le lendemain de « maintenant ». */
export function reservationsDeDemo(maintenant: Instant): Reservation[] {
  const j = demain(maintenant, 'Europe/Paris');
  const r = (id: string, espaceId: string, membreId: string, de: string, a: string, places: number, statut: Reservation['statut'] = 'confirmee'): Reservation => ({
    id,
    espaceId,
    membreId,
    debut: versInstant(j, de, 'Europe/Paris'),
    fin: versInstant(j, a, 'Europe/Paris'),
    places,
    statut,
  });
  return [
    r('r-001', 'rhone', 'm-ana', '10:00', '11:00', 8),
    r('r-002', 'rhone', 'm-bao', '14:00', '16:00', 4),
    r('r-003', 'saone', 'm-chloe', '09:00', '12:00', 1),
    r('r-004', 'rhone', 'm-dina', '16:00', '17:00', 3, 'annulee'),
    r('r-005', 'croix-rousse', 'm-croix', '09:00', '10:30', 10),
    r('r-006', 'confluence', 'm-moi', '13:00', '18:00', 1),
  ];
}
