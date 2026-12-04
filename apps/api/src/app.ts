import { createServer, type Server } from 'node:http';
import { CATALOGUE, type Espace, type Instant, type Reservation, horlogeSysteme, reservationsDeDemo } from '@escale/domain';
import type { Contexte } from './contexte';
import { Routeur, ecrire, erreur, json, lireCorps } from './http';
import { creerMagasin } from './magasin';
import { reconcilierListeAttente } from './liste-attente';
import { MODULES_DE_ROUTES } from './routes/index';

export interface OptionsApp {
  /** Horloge injectable : les tests figent le temps. */
  maintenant?: () => Instant;
  espaces?: Espace[];
  /** Réservations de départ ; par défaut, les données de démonstration. */
  reservations?: Reservation[];
}

export function creerApp(options: OptionsApp = {}) {
  const maintenant = options.maintenant ?? horlogeSysteme;
  const magasin = creerMagasin(options.espaces ?? CATALOGUE, options.reservations ?? reservationsDeDemo(maintenant()));
  const ctx: Contexte = { magasin, maintenant };

  const routeur = new Routeur();
  routeur.route('GET', '/health', () => json(200, { ok: true, maintenant: maintenant() }));
  for (const enregistrer of MODULES_DE_ROUTES) enregistrer(routeur, ctx);

  const serveur: Server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const methode = req.method ?? 'GET';
    if (methode === 'OPTIONS') {
      ecrire(res, { statut: 204, entetes: { 'access-control-allow-methods': 'GET,POST,DELETE', 'access-control-allow-headers': 'content-type' } });
      return;
    }
    try {
      reconcilierListeAttente(ctx);
      const trouve = routeur.trouver(methode, url.pathname);
      if ('inconnu' in trouve) {
        ecrire(res, trouve.methodeInterdite ? erreur(405, 'METHODE_INTERDITE', `${methode} non permis ici.`) : erreur(404, 'ROUTE_INCONNUE', `${methode} ${url.pathname} n’existe pas.`));
        return;
      }
      const corps = await lireCorps(req);
      if (corps === Symbol.for('json-invalide')) {
        ecrire(res, erreur(400, 'JSON_INVALIDE', 'Le corps de la requête n’est pas du JSON valide.'));
        return;
      }
      ecrire(res, await trouve.g({ methode, chemin: url.pathname, params: trouve.params, query: url.searchParams, corps }));
    } catch (e) {
      console.error(e);
      ecrire(res, erreur(500, 'ERREUR_INTERNE', 'Erreur interne.'));
    }
  });

  return { serveur, magasin };
}
