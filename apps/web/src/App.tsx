import { type Espace, demain } from '@escale/domain';
import { useEffect, useState } from 'react';
import { api } from './api';
import { CarteEspaces } from './CarteEspaces';
import { Creneaux } from './Creneaux';

const lireUrl = () => new URLSearchParams(window.location.search);
type TypeFiltre = 'tous' | Espace['type'];
const estTypeFiltre = (valeur: string | null): valeur is TypeFiltre =>
  valeur === 'tous' || valeur === 'poste' || valeur === 'bureau' || valeur === 'salle';

export function App() {
  const [espaces, setEspaces] = useState<Espace[]>([]);
  const [espaceId, setEspaceId] = useState(lireUrl().get('espace') ?? 'rhone');
  const [date, setDate] = useState(lireUrl().get('date') ?? '');
  const [type, setType] = useState<TypeFiltre>(() => {
    const valeur = lireUrl().get('type');
    return estTypeFiltre(valeur) ? valeur : 'tous';
  });
  const [heure, setHeure] = useState(lireUrl().get('heure') ?? '');
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    api
      .espaces()
      .then(setEspaces)
      .catch((e: unknown) => setErreur(e instanceof Error ? e.message : 'API injoignable.'));
  }, []);

  useEffect(() => {
    if (date) return;
    api
      .sante()
      .then((s) => setDate((actuelle) => actuelle || demain(s.maintenant, 'Europe/Paris')))
      .catch((e: unknown) => setErreur(e instanceof Error ? e.message : 'Impossible de déterminer la date.'));
  }, [date]);

  useEffect(() => {
    if (!date) return;
    const p = new URLSearchParams({ espace: espaceId, date, type, heure });
    window.history.replaceState(null, '', `?${p}`);
  }, [espaceId, date, type, heure]);

  const espace = espaces.find((e) => e.id === espaceId);

  return (
    <main>
      <header>
        <h1>Escale</h1>
        <p>Trouvez un espace disponible à Lyon ou à Montréal.</p>
      </header>
      {erreur ? <p className="erreur">{erreur}</p> : null}
      <section className="filtres">
        <label>
          Date de réservation
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
        </label>
      </section>
      {date ? (
        <CarteEspaces
          espaces={espaces}
          date={date}
          type={type}
          heure={heure}
          onTypeChange={setType}
          onHeureChange={setHeure}
          onChoisir={setEspaceId}
        />
      ) : null}
      {espace && date ? (
        <section id="reservation" className="reservation">
          <h2>Réserver · {espace.nom}</h2>
          <Creneaux espace={espace} date={date} />
        </section>
      ) : null}
    </main>
  );
}
