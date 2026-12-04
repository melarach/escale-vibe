// Contrat de l'Atelier 3 : la règle des conflits de réservation.
// Ne pas modifier : on corrige le code, jamais le contrat (npm run garde).
//
// verifierDemande(espace, existantes, demande, maintenant) → { ok: true } | { ok: false, code, message }
// Codes : DUREE_INVALIDE, DANS_LE_PASSE, HORS_HORAIRES, PLACES_INVALIDES, CAPACITE_DEPASSEE, CRENEAU_OCCUPE.
// POST /reservations renvoie 409 { code, message } quand la règle refuse.
import { execFileSync } from 'node:child_process';
import { CATALOGUE, type Demande, type Espace, verifierDemande } from '@escale/domain';
import { afterEach, describe, expect, it } from 'vitest';
import { MAINTENANT, RACINE, demarrer, existe, fichiers, lire, paris, resa } from './outils';

const rhone = CATALOGUE.find((e) => e.id === 'rhone') as Espace; // salle partagée, 8 places, lun–ven 08:00–20:00
const saone = CATALOGUE.find((e) => e.id === 'saone') as Espace; // bureau privatif, 4 personnes, lun–sam 08:00–20:00

const demande = (espaceId: string, de: string, a: string, places = 1, jour?: string): Demande => ({
  espaceId,
  membreId: 'm-test',
  debut: paris(de, jour),
  fin: paris(a, jour),
  places,
});
const code = (v: ReturnType<typeof verifierDemande>) => (v.ok ? 'OK' : v.code);

describe('Atelier 3 · verifierDemande', () => {
  it('1 · l’exemple de la spec : 6 places réservées + 4 demandées > 8', () => {
    expect(code(verifierDemande(rhone, [resa('rhone', '09:00', '10:00', 6)], demande('rhone', '09:30', '11:00', 4), MAINTENANT))).toBe('CAPACITE_DEPASSEE');
    expect(code(verifierDemande(rhone, [resa('rhone', '09:00', '10:00', 6)], demande('rhone', '09:30', '11:00', 2), MAINTENANT))).toBe('OK');
  });

  it('2 · intervalles semi-ouverts : finir à 10:00 et commencer à 10:00 ne se chevauchent pas', () => {
    const occupe = [resa('saone', '09:00', '10:00')];
    expect(code(verifierDemande(saone, occupe, demande('saone', '10:00', '11:00'), MAINTENANT))).toBe('OK');
    expect(code(verifierDemande(saone, occupe, demande('saone', '09:30', '10:30'), MAINTENANT))).toBe('CRENEAU_OCCUPE');
  });

  it('3 · la capacité se compte au pire moment, pas en additionnant tout', () => {
    const existantes = [resa('rhone', '09:00', '10:00', 5), resa('rhone', '10:00', '11:00', 5)];
    expect(code(verifierDemande(rhone, existantes, demande('rhone', '09:00', '11:00', 3), MAINTENANT))).toBe('OK');
    expect(code(verifierDemande(rhone, existantes, demande('rhone', '09:00', '11:00', 4), MAINTENANT))).toBe('CAPACITE_DEPASSEE');
  });

  it('4 · les réservations annulées ne comptent pas', () => {
    const existantes = [resa('saone', '09:00', '12:00', 1, { statut: 'annulee' })];
    expect(code(verifierDemande(saone, existantes, demande('saone', '10:00', '11:00'), MAINTENANT))).toBe('OK');
  });

  it('5 · hors des horaires d’ouverture, ou un jour de fermeture', () => {
    expect(code(verifierDemande(rhone, [], demande('rhone', '07:00', '09:00'), MAINTENANT))).toBe('HORS_HORAIRES');
    expect(code(verifierDemande(rhone, [], demande('rhone', '19:00', '20:30'), MAINTENANT))).toBe('HORS_HORAIRES');
    expect(code(verifierDemande(rhone, [], demande('rhone', '10:00', '11:00', 1, '2026-12-12'), MAINTENANT))).toBe('HORS_HORAIRES'); // samedi
    expect(code(verifierDemande(rhone, [], demande('rhone', '08:00', '20:00'), MAINTENANT))).toBe('OK');
  });

  it('6 · ni dans le passé, ni de durée nulle ou négative', () => {
    expect(code(verifierDemande(rhone, [], demande('rhone', '09:00', '10:00', 1, '2026-12-04'), MAINTENANT))).toBe('DANS_LE_PASSE');
    expect(code(verifierDemande(rhone, [], demande('rhone', '10:00', '10:00'), MAINTENANT))).toBe('DUREE_INVALIDE');
    expect(code(verifierDemande(rhone, [], demande('rhone', '11:00', '10:00'), MAINTENANT))).toBe('DUREE_INVALIDE');
  });

  it('7 · un nombre de places entre 1 et la capacité', () => {
    expect(code(verifierDemande(rhone, [], demande('rhone', '09:00', '10:00', 0), MAINTENANT))).toBe('PLACES_INVALIDES');
    expect(code(verifierDemande(rhone, [], demande('rhone', '09:00', '10:00', 9), MAINTENANT))).toBe('PLACES_INVALIDES');
    expect(code(verifierDemande(saone, [], demande('saone', '09:00', '10:00', 5), MAINTENANT))).toBe('PLACES_INVALIDES');
  });

  it('8 · un refus explique pourquoi', () => {
    const v = verifierDemande(rhone, [resa('rhone', '09:00', '10:00', 8)], demande('rhone', '09:00', '10:00'), MAINTENANT);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.message.length).toBeGreaterThan(10);
  });
});

describe('Atelier 3 · POST /reservations', () => {
  let api: Awaited<ReturnType<typeof demarrer>>;
  afterEach(() => api?.fermer());

  it('9 · refuse en 409 avec { code, message }', async () => {
    api = await demarrer({ reservations: [resa('rhone', '10:00', '11:00', 8)] });
    const r = await api.appeler('POST', '/reservations', demande('rhone', '10:00', '11:00'));
    expect(r.statut).toBe(409);
    expect(r.json).toMatchObject({ code: 'CAPACITE_DEPASSEE', message: expect.any(String) });
  });

  it('10 · accepte, puis refuse le même bureau privatif', async () => {
    api = await demarrer();
    expect((await api.appeler('POST', '/reservations', demande('saone', '14:00', '15:00'))).statut).toBe(201);
    const deuxieme = await api.appeler('POST', '/reservations', demande('saone', '14:30', '15:30'));
    expect(deuxieme.statut).toBe(409);
    expect(deuxieme.json.code).toBe('CRENEAU_OCCUPE');
  });
});

describe('Atelier 3 · la trace de la méthode', () => {
  it('11 · spec, plan et tâches sont dans specs/conflits/', () => {
    for (const f of ['spec.md', 'plan.md', 'tasks.md']) expect(existe(`specs/conflits/${f}`), `specs/conflits/${f}`).toBe(true);
    const spec = lire('specs/conflits/spec.md');
    expect((spec.match(/étant donné/gi) ?? []).length, 'spec.md : au moins 3 critères « Étant donné »').toBeGreaterThanOrEqual(3);
    expect((lire('specs/conflits/tasks.md').match(/- \[x\]/gi) ?? []).length, 'tasks.md : des tâches cochées').toBeGreaterThanOrEqual(3);
  });

  it('12 · vos propres tests unitaires existent, et ont été commités avant le code', () => {
    const tests = fichiers('packages/domain/src/reservations', (f) => f.endsWith('.test.ts'));
    expect(tests.length, 'des tests unitaires dans packages/domain/src/reservations/').toBeGreaterThan(0);
    // Ordre des commits : vérifié seulement si le dépôt Git est disponible.
    const git = (...args: string[]) => execFileSync('git', args, { cwd: RACINE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    let premierTest = '';
    let premierCode = '';
    try {
      premierTest = git('log', '--reverse', '--format=%ct', '--diff-filter=A', '--', ...tests).split('\n')[0] ?? '';
      premierCode = git('log', '--reverse', '--format=%ct', '-G', 'CAPACITE_DEPASSEE', '--', 'packages/domain/src/reservations/conflits.ts').split('\n')[0] ?? '';
    } catch {
      return;
    }
    if (premierTest && premierCode) expect(Number(premierTest), 'git log : les tests rouges doivent précéder le code').toBeLessThanOrEqual(Number(premierCode));
  });
});
// test
// tes2
