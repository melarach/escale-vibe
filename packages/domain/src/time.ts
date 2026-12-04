// Le temps d'Escale. C'est le SEUL fichier du domaine autorisé à utiliser Date.
//
// Conventions :
//  - un instant est une chaîne ISO 8601 en UTC (« 2026-12-07T09:00:00.000Z ») ;
//  - les heures d'ouverture et les créneaux affichés sont en heure LOCALE de l'espace (son fuseau) ;
//  - on compare toujours des instants UTC, on n'affiche que des heures locales.

export type Instant = string;

const MINUTE = 60_000;

export const versMs = (i: Instant): number => Date.parse(i);
export const depuisMs = (ms: number): Instant => new Date(ms).toISOString();
export const ajouterMinutes = (i: Instant, minutes: number): Instant => depuisMs(versMs(i) + minutes * MINUTE);
export const minutesEntre = (a: Instant, b: Instant): number => (versMs(b) - versMs(a)) / MINUTE;

/** L'horloge du système. Partout ailleurs, l'heure courante est passée en paramètre. */
export const horlogeSysteme = (): Instant => new Date().toISOString();

export function estInstantValide(s: unknown): s is Instant {
  return typeof s === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(s) && !Number.isNaN(Date.parse(s));
}

/** « 2026-12-07 » : une date de calendrier qui existe. */
export function estDateValide(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(s)) return false;
  const [a, m, j] = s.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  return d.getUTCFullYear() === a && d.getUTCMonth() === m - 1 && d.getUTCDate() === j;
}

/** Le jour de la semaine d'une date de calendrier : 1 = lundi … 7 = dimanche. */
export function jourSemaine(date: string): number {
  const [a, m, j] = date.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, j)).getUTCDay() || 7;
}

export interface PartiesLocales {
  date: string; // AAAA-MM-JJ
  heure: string; // HH:MM
  jourSemaine: number; // 1 = lundi … 7 = dimanche
  minutesDuJour: number;
}

const formats = new Map<string, Intl.DateTimeFormat>();
function format(fuseau: string): Intl.DateTimeFormat {
  let f = formats.get(fuseau);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone: fuseau,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    });
    formats.set(fuseau, f);
  }
  return f;
}
const JOURS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

/** L'heure qu'il est dans le fuseau de l'espace à cet instant. */
export function partiesLocales(i: Instant, fuseau: string): PartiesLocales {
  const p: Record<string, string> = {};
  for (const { type, value } of format(fuseau).formatToParts(new Date(versMs(i)))) p[type] = value;
  const heure = `${p.hour}:${p.minute}`;
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    heure,
    jourSemaine: JOURS[p.weekday],
    minutesDuJour: Number(p.hour) * 60 + Number(p.minute),
  };
}

/** L'instant UTC qui correspond à « telle date, telle heure, dans tel fuseau ». */
export function versInstant(date: string, heure: string, fuseau: string): Instant {
  const [a, m, j] = date.split('-').map(Number);
  const [h, mi] = heure.split(':').map(Number);
  const naif = Date.UTC(a, m - 1, j, h, mi);
  let essai = naif;
  for (let k = 0; k < 2; k++) {
    const loc = partiesLocales(depuisMs(essai), fuseau);
    const [la, lm, lj] = loc.date.split('-').map(Number);
    const vuLocal = Date.UTC(la, lm - 1, lj, Math.floor(loc.minutesDuJour / 60), loc.minutesDuJour % 60);
    essai += naif - vuLocal;
  }
  return depuisMs(essai);
}

/** « 2026-12-07 » → « 2026-12-08 ». */
export function jourSuivant(date: string): string {
  const [a, m, j] = date.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, j + 1)).toISOString().slice(0, 10);
}

/** La date locale du lendemain, dans le fuseau donné. */
export const demain = (maintenant: Instant, fuseau: string): string => jourSuivant(partiesLocales(maintenant, fuseau).date);
