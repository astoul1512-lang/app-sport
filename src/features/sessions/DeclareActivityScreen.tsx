// Déclaration d'une activité déjà faite (docs/SPEC-AJUSTEMENTS-1.md §1 et §3) :
// sport, date, durée, effort 1-10. Alimente directement les jauges de la semaine.

import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { isoDate } from "../../domain/dates";
import { fr } from "../../i18n/fr";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../auth/auth-context";

const t = fr.declarer;

export function DeclareActivityScreen() {
  const { session } = useAuth();
  const sportId = useId();
  const dateId = useId();
  const dureeId = useId();
  const effortId = useId();

  const [sport, setSport] = useState("");
  const [date, setDate] = useState(isoDate(new Date()));
  const [minutes, setMinutes] = useState("");
  const [effort, setEffort] = useState(5);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);

  async function save() {
    if (!session) return;
    setError(undefined);
    const parsedMinutes = Number(minutes.trim().replace(",", "."));
    if (
      sport.trim() === "" ||
      !Number.isFinite(parsedMinutes) ||
      parsedMinutes <= 0 ||
      !date ||
      date > isoDate(new Date()) // une activité déjà faite ne peut pas être future
    ) {
      setError(t.champsRequis);
      return;
    }
    const { error: insertError } = await supabase.from("sessions").insert({
      user_id: session.user.id,
      kind: "activity",
      title: sport.trim(),
      activity_type: sport.trim(),
      planned_on: date,
      duration_s: Math.round(parsedMinutes * 60),
      rpe: effort,
      origin: "extra",
      completed_at: new Date(`${date}T12:00:00`).toISOString(),
    });
    if (insertError) {
      setError(fr.commun.erreurInattendue);
      return;
    }
    setSaved(true);
  }

  if (saved) {
    return (
      <main className="ecran">
        <h1>{t.titre}</h1>
        <p role="status">{t.enregistree}</p>
        <Link className="bouton" to="/accueil">
          {fr.onglets.accueil}
        </Link>
      </main>
    );
  }

  return (
    <main className="ecran">
      <h1>{t.titre}</h1>
      <div className="formulaire">
        <div className="champ">
          <label className="champ__label" htmlFor={sportId}>
            {t.sport}
          </label>
          <input
            id={sportId}
            className="champ__input"
            type="text"
            value={sport}
            onChange={(e) => setSport(e.target.value)}
          />
          <p className="champ__aide">{t.sportExemple}</p>
        </div>
        <div className="champ">
          <label className="champ__label" htmlFor={dateId}>
            {t.date}
          </label>
          <input
            id={dateId}
            className="champ__input"
            type="date"
            value={date}
            max={isoDate(new Date())}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div className="champ">
          <label className="champ__label" htmlFor={dureeId}>
            {t.dureeMin}
          </label>
          <input
            id={dureeId}
            className="champ__input"
            type="text"
            inputMode="decimal"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </div>
        <div className="champ">
          <div className="curseur__entete">
            <label className="champ__label" htmlFor={effortId}>
              {t.effort}
            </label>
            <span className="curseur__valeur">{effort}</span>
          </div>
          <input
            id={effortId}
            className="curseur"
            type="range"
            min={1}
            max={10}
            step={1}
            value={effort}
            onChange={(e) => setEffort(Number(e.target.value))}
          />
        </div>
        {error && (
          <p className="formulaire__erreur" role="alert">
            {error}
          </p>
        )}
        <button className="bouton" type="button" onClick={() => void save()}>
          {fr.commun.enregistrer}
        </button>
      </div>
    </main>
  );
}
