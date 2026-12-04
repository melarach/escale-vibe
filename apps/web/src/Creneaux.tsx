import type { Espace } from '@escale/domain';
import { useCallback, useEffect, useState } from 'react';
import { type Creneau, type EntreeAttente, ErreurApi, MOI, api } from './api';

export function Creneaux({ espace, date }: { espace: Espace; date: string }) {
  const [creneaux, setCreneaux] = useState<Creneau[] | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const [indispo, setIndispo] = useState<string | null>(null);
  const [attente, setAttente] = useState<EntreeAttente | null>(null);

  const charger = useCallback(() => {
    setIndispo(null);
    api
      .disponibilites(espace.id, date)
      .then((d) => setCreneaux(d.creneaux))
      .catch((e: unknown) => {
        setCreneaux([]);
        if (e instanceof ErreurApi && e.code === 'ROUTE_INCONNUE') setIndispo('Les disponibilités ne sont pas encore servies par l’API (Atelier 2).');
        else setIndispo(e instanceof Error ? e.message : 'Erreur inconnue');
      });
  }, [espace.id, date]);

  useEffect(() => {
    setMessage(null);
    setAttente(null);
    charger();
  }, [charger]);

  function afficherErreur(e: unknown, texteDefaut: string) {
    setMessage({ ok: false, texte: e instanceof Error ? e.message : texteDefaut });
  }

  async function reserver(c: Creneau) {
    try {
      await api.reserver({ espaceId: espace.id, membreId: MOI, debut: c.debut, fin: c.fin, places: 1 });
      setMessage({ ok: true, texte: `Réservé : ${espace.nom}, ${c.heure}.` });
      charger();
    } catch (e) {
      afficherErreur(e, 'Réservation impossible.');
    }
  }

  async function rejoindreAttente(creneau: Creneau) {
    try {
      const entree = await api.inscrireAttente(espace.id, {
        membreId: MOI,
        debut: creneau.debut,
        fin: creneau.fin,
        places: 1,
      });
      setAttente(entree);
      setMessage({ ok: true, texte: `Inscription ajoutée à la liste d’attente pour ${creneau.heure}.` });
    } catch (e) {
      afficherErreur(e, 'Inscription en liste d’attente impossible.');
    }
  }

  async function actualiserAttente() {
    if (!attente) return;
    try {
      const entree = await api.lireAttente(attente.id);
      setAttente(entree);
      if (entree.statut === 'en_attente') {
        setMessage({ ok: true, texte: `Vous êtes en liste d’attente, position ${entree.position ?? 'inconnue'}.` });
      } else if (entree.statut === 'promue') {
        setMessage({ ok: true, texte: `Votre demande est promue. Confirmez avant ${entree.expireLe}.` });
      } else if (entree.statut === 'confirmee') {
        setMessage({ ok: true, texte: 'Votre inscription est confirmée.' });
      } else if (entree.statut === 'expiree') {
        setMessage({ ok: false, texte: 'Votre promotion a expiré.' });
      } else {
        setMessage({ ok: false, texte: 'Votre inscription a été annulée.' });
      }
    } catch (e) {
      afficherErreur(e, 'Actualisation de la liste d’attente impossible.');
    }
  }

  async function confirmerAttente() {
    if (!attente) return;
    try {
      await api.confirmerAttente(attente.id);
      setAttente({ ...attente, statut: 'confirmee' });
      setMessage({ ok: true, texte: `Succès : inscription confirmée pour ${espace.nom}.` });
      charger();
    } catch (e) {
      afficherErreur(e, 'Confirmation impossible.');
    }
  }

  async function annulerAttente() {
    if (!attente) return;
    try {
      await api.annulerAttente(attente.id);
      setAttente({ ...attente, statut: 'annulee' });
      setMessage({ ok: true, texte: 'Inscription en liste d’attente annulée.' });
    } catch (e) {
      afficherErreur(e, 'Désinscription impossible.');
    }
  }

  if (indispo) return <p className="info">{indispo}</p>;
  if (!creneaux) return <p className="info">Chargement…</p>;
  if (creneaux.length === 0) return <p className="info">Fermé ce jour-là.</p>;

  return (
    <section>
      <h2>
        {espace.nom} · {date}
      </h2>
      {message ? (
        <p className={message.ok ? 'succes' : 'erreur'} role="status">
          {message.texte}
        </p>
      ) : null}
      {attente ? (
        <div className="attente-actions">
          {attente.statut === 'en_attente' || attente.statut === 'promue' ? (
            <>
              <button type="button" onClick={actualiserAttente}>Actualiser la liste d’attente</button>
              {attente.statut === 'promue' ? (
                <button type="button" onClick={confirmerAttente}>Confirmer l’inscription</button>
              ) : null}
              <button type="button" onClick={annulerAttente}>Se désinscrire</button>
            </>
          ) : null}
        </div>
      ) : null}
      <ul className="creneaux">
        {creneaux.map((c) => (
          <li key={c.debut} data-testid={`creneau-${c.heure}`}>
            <span className="heure">{c.heure}</span>
            <span className="places">{c.placesLibres > 0 ? `${c.placesLibres} place(s) libre(s)` : 'Complet'}</span>
            {c.placesLibres > 0 ? (
              <button type="button" onClick={() => reserver(c)}>Réserver</button>
            ) : (
              <button type="button" onClick={() => rejoindreAttente(c)}>Liste d’attente</button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}