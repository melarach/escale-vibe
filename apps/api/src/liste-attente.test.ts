import { afterEach, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { CATALOGUE, ajouterMinutes, versInstant, type Instant, type Reservation } from '@escale/domain';
import { creerApp } from './app';

const maintenantInitial: Instant = '2026-12-06T09:00:00.000Z';
const debut = versInstant('2026-12-07', '10:00', 'Europe/Paris');
const fin = versInstant('2026-12-07', '11:00', 'Europe/Paris');
let app: ReturnType<typeof creerApp> | undefined;

interface Appel {
  statut: number;
  json: any;
}

function resa(id: string, membreId: string, places: number): Reservation {
  return { id, espaceId: 'rhone', membreId, debut, fin, places, statut: 'confirmee' };
}

async function demarrer() {
  const horloge = { instant: maintenantInitial };
  app = creerApp({
    espaces: CATALOGUE,
    maintenant: () => horloge.instant,
    reservations: [resa('r-gros', 'm-gros', 6), resa('r-petit', 'm-petit', 2)],
  });
  await new Promise<void>((resolve) => app!.serveur.listen(0, resolve));
  const adresse = app.serveur.address() as AddressInfo;
  const base = `http://localhost:${adresse.port}`;
  const appeler = async (methode: string, chemin: string, corps?: unknown): Promise<Appel> => {
    const reponse = await fetch(base + chemin, {
      method: methode,
      headers: { 'content-type': 'application/json' },
      body: corps === undefined ? undefined : JSON.stringify(corps),
    });
    const texte = await reponse.text();
    return { statut: reponse.status, json: texte ? JSON.parse(texte) : undefined };
  };
  return { horloge, appeler };
}

afterEach(async () => {
  if (app) await new Promise<void>((resolve, reject) => app!.serveur.close((erreur) => (erreur ? reject(erreur) : resolve())));
  app = undefined;
});
const corpsAttente = (membreId: string, places = 1) => ({ membreId, debut, fin, places });
const inscrire = (appeler: (methode: string, chemin: string, corps?: unknown) => Promise<Appel>, membreId: string, places = 1) =>
  appeler('POST', '/spaces/rhone/waitlist', corpsAttente(membreId, places));

describe('API liste d’attente · inscription', () => {
  it('retourne les positions FIFO, refuse les doublons, les conflits membre et les créneaux disponibles', async () => {
    const { appeler } = await demarrer();
    const ana = await inscrire(appeler, 'm-ana');
    const bao = await inscrire(appeler, 'm-bao');

    expect(ana.statut).toBe(201);
    expect(ana.json).toMatchObject({ id: expect.any(String), position: 1, statut: 'en_attente' });
    expect(bao.json.position).toBe(2);
    expect((await inscrire(appeler, 'm-ana')).json.code).toBe('DEJA_INSCRIT');
    expect((await inscrire(appeler, 'm-petit')).json.code).toBe('CONFLIT_MEMBRE');
    expect((await appeler('POST', '/spaces/rhone/waitlist', {
      membreId: 'm-disponible',
      debut: versInstant('2026-12-07', '12:00', 'Europe/Paris'),
      fin: versInstant('2026-12-07', '13:00', 'Europe/Paris'),
      places: 1,
    })).json.code).toBe('CRENEAU_DISPONIBLE');

    await appeler('DELETE', `/waitlist/${ana.json.id}`);
    expect((await appeler('GET', `/waitlist/${bao.json.id}`)).json).toMatchObject({ statut: 'en_attente', position: 1 });
  });

  it('ne saute pas la demande FIFO trop grande après une libération partielle', async () => {
    const { appeler } = await demarrer();
    const premier = await inscrire(appeler, 'm-grand', 3);
    const suivant = await inscrire(appeler, 'm-petit-attente', 1);
    await appeler('DELETE', '/reservations/r-petit');

    expect((await appeler('GET', `/waitlist/${premier.json.id}`)).json).toMatchObject({ statut: 'en_attente', position: 1 });
    expect((await appeler('GET', `/waitlist/${suivant.json.id}`)).json).toMatchObject({ statut: 'en_attente', position: 2 });
  });
});

describe('API liste d’attente · promotions', () => {
  it('réserve la capacité, expire exactement à 30 minutes et promeut le suivant paresseusement', async () => {
    const { appeler, horloge } = await demarrer();
    const ana = await inscrire(appeler, 'm-ana', 2);
    const bao = await inscrire(appeler, 'm-bao', 2);
    await appeler('DELETE', '/reservations/r-petit');

    const promue = (await appeler('GET', `/waitlist/${ana.json.id}`)).json;
    expect(promue.statut).toBe('promue');
    expect(promue.expireLe).toBe(ajouterMinutes(maintenantInitial, 30));
    expect(promue).not.toHaveProperty('position');
    expect((await appeler('GET', '/members/m-ana/notifications')).json).toHaveLength(1);

    const réservationIntruse = await appeler('POST', '/reservations', {
      espaceId: 'rhone',
      membreId: 'm-intrus',
      debut,
      fin,
      places: 1,
    });
    expect(réservationIntruse.statut).toBe(409);

    horloge.instant = ajouterMinutes(maintenantInitial, 30);
    const confirmationTardive = await appeler('POST', `/waitlist/${ana.json.id}/confirm`);
    expect(confirmationTardive).toMatchObject({ statut: 409, json: { code: 'EXPIREE' } });
    expect((await appeler('GET', `/waitlist/${ana.json.id}`)).json.statut).toBe('expiree');
    expect((await appeler('GET', `/waitlist/${bao.json.id}`)).json.statut).toBe('promue');
  });

  it('annule une entrée promue en libérant sa place pour la suivante', async () => {
    const { appeler } = await demarrer();
    const ana = await inscrire(appeler, 'm-ana');
    const bao = await inscrire(appeler, 'm-bao');
    const cyd = await inscrire(appeler, 'm-cyd');
    await appeler('DELETE', '/reservations/r-petit');
    expect((await appeler('GET', `/waitlist/${ana.json.id}`)).json.statut).toBe('promue');
    expect((await appeler('GET', `/waitlist/${bao.json.id}`)).json.statut).toBe('promue');

    expect((await appeler('DELETE', `/waitlist/${ana.json.id}`)).statut).toBe(204);
    expect((await appeler('GET', `/waitlist/${ana.json.id}`)).json.statut).toBe('annulee');
    expect((await appeler('GET', `/waitlist/${cyd.json.id}`)).json.statut).toBe('promue');
    expect((await appeler('GET', '/members/m-cyd/notifications')).json).toHaveLength(1);
  });

  it('refuse la confirmation avant promotion et distingue les identifiants inconnus', async () => {
    const { appeler } = await demarrer();
    const ana = await inscrire(appeler, 'm-ana');

    expect(await appeler('POST', `/waitlist/${ana.json.id}/confirm`)).toMatchObject({
      statut: 409,
      json: { code: 'NON_PROMUE' },
    });
    for (const [methode, chemin] of [
      ['GET', '/waitlist/inconnu'],
      ['DELETE', '/waitlist/inconnu'],
      ['POST', '/waitlist/inconnu/confirm'],
    ]) {
      expect(await appeler(methode, chemin)).toMatchObject({ statut: 404, json: { code: 'INSCRIPTION_INCONNUE' } });
    }
  });
});
