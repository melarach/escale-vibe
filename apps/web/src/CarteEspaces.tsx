import type { Espace, TypeEspace } from '@escale/domain';
import { useEffect, useMemo, useState } from 'react';
import { type Disponibilites, api } from './api';

type TypeFiltre = TypeEspace | 'tous';
type EspaceDisponible = { espace: Espace; disponibilites: Disponibilites };

const TYPES: { valeur: TypeFiltre; libelle: string }[] = [
  { valeur: 'tous', libelle: 'Tous les types' },
  { valeur: 'poste', libelle: 'Postes' },
  { valeur: 'bureau', libelle: 'Bureaux' },
  { valeur: 'salle', libelle: 'Salles' },
];

const nomsTypes: Record<TypeEspace, string> = { poste: 'Poste', bureau: 'Bureau', salle: 'Salle' };

export function CarteEspaces({
  espaces,
  date,
  type,
  heure,
  onTypeChange,
  onHeureChange,
  onChoisir,
}: {
  espaces: Espace[];
  date: string;
  type: TypeFiltre;
  heure: string;
  onTypeChange: (type: TypeFiltre) => void;
  onHeureChange: (heure: string) => void;
  onChoisir: (espaceId: string) => void;
}) {
  const [disponibilites, setDisponibilites] = useState<Record<string, Disponibilites>>({});
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!date || espaces.length === 0) return;
    let active = true;
    setChargement(true);
    setDisponibilites({});
    setErreur(null);
    Promise.all(espaces.map(async (espace) => [espace.id, await api.disponibilites(espace.id, date)] as const))
      .then((resultats) => {
        if (active) setDisponibilites(Object.fromEntries(resultats));
      })
      .catch((e: unknown) => {
        if (active) setErreur(e instanceof Error ? e.message : 'Impossible de charger les disponibilités.');
      })
      .finally(() => {
        if (active) setChargement(false);
      });
    return () => {
      active = false;
    };
  }, [espaces, date]);

  const heures = useMemo(
    () =>
      [...new Set(Object.values(disponibilites).flatMap((d) => d.creneaux.filter((c) => c.placesLibres > 0).map((c) => c.heure)))].sort(),
    [disponibilites],
  );
  const espacesFiltres = useMemo(
    () =>
      espaces.flatMap((espace) => {
        const dispo = disponibilites[espace.id];
        if (!dispo || (type !== 'tous' && espace.type !== type)) return [];
        const creneauxLibres = dispo.creneaux.filter((c) => c.placesLibres > 0);
        const correspond = heure ? creneauxLibres.some((c) => c.heure === heure) : creneauxLibres.length > 0;
        return correspond ? [{ espace, disponibilites: dispo }] : [];
      }),
    [disponibilites, espaces, heure, type],
  );

  return (
    <section className="exploration" aria-label="Espaces disponibles">
      <div className="filtres">
        <label>
          Type d’espace
          <select value={type} onChange={(e) => onTypeChange(e.target.value as TypeFiltre)} aria-label="Filtrer par type">
            {TYPES.map((option) => (
              <option key={option.valeur} value={option.valeur}>
                {option.libelle}
              </option>
            ))}
          </select>
        </label>
        <label>
          Créneau disponible
          <select value={heure} onChange={(e) => onHeureChange(e.target.value)} aria-label="Filtrer par créneau">
            <option value="">Tous les créneaux</option>
            {heures.map((h) => (
              <option key={h} value={h}>
                {h}
              </option>
            ))}
          </select>
        </label>
      </div>
      {chargement ? <p className="info" role="status">Recherche des disponibilités…</p> : null}
      {erreur ? <p className="erreur" role="alert">Disponibilités indisponibles : {erreur}</p> : null}
      {!chargement && !erreur && espaces.length > 0 && espacesFiltres.length === 0 ? (
        <p className="info">Aucun espace disponible pour ces filtres à cette date.</p>
      ) : null}
      <div className="grille-espaces">
        {espacesFiltres.map(({ espace, disponibilites: dispo }: EspaceDisponible) => {
          const libres = dispo.creneaux.filter((c) => c.placesLibres > 0 && (!heure || c.heure === heure));
          return (
            <article className="carte-espace" key={espace.id}>
              <div className="carte-espace-entete">
                <span className="type-espace">{nomsTypes[espace.type]}</span>
                <span className="capacite-espace">{espace.capacite} places</span>
              </div>
              <h2>{espace.nom}</h2>
              <p className="details-espace">{espace.fuseau === 'America/Toronto' ? 'Montréal' : 'Lyon'} · Ouvert {espace.ouverture.debut}–{espace.ouverture.fin}</p>
              <p className="disponibilite-espace">
                {heure
                  ? `${heure} · ${libres[0]?.placesLibres} place(s) libre(s)`
                  : `${libres.length} créneau(x) libre(s)${libres.length ? ` · ${libres.slice(0, 4).map((c) => c.heure).join(', ')}` : ''}`}
              </p>
              <button type="button" onClick={() => onChoisir(espace.id)}>Voir les créneaux</button>
            </article>
          );
        })}
      </div>
      <p className="note-disponibilites">Les disponibilités sont calculées pour la date sélectionnée.</p>
    </section>
  );
}
