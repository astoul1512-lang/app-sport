// Modifier mon profil : les mêmes réglages que l'étape « Objectif » de
// l'onboarding (objectif, curseurs, zones), sur une seule page.

import { useState } from "react";
import { Link } from "react-router-dom";
import { BodyMap } from "../../components/BodyMap";
import { GoalCards } from "../../components/GoalCards";
import { SilhouetteSliders } from "../../components/SilhouetteSliders";
import { GOAL_KEYS, type GoalKey } from "../../domain/goals";
import type { Zone } from "../../domain/extra-session";
import { describeGoalGap, levelsFromLegacySilhouette } from "../../domain/silhouette";
import { ZONES } from "../../domain/extra-session";
import { fr } from "../../i18n/fr";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../auth/auth-context";

function asGoal(value: string | null | undefined): GoalKey | undefined {
  return GOAL_KEYS.includes(value as GoalKey) ? (value as GoalKey) : undefined;
}

export function EditProfileScreen() {
  const { profile, refreshProfile } = useAuth();
  const sex = profile?.sex === "female" ? "female" : "male";

  const legacyNow = levelsFromLegacySilhouette(profile?.silhouette_now ?? 2);
  const legacyGoal = levelsFromLegacySilhouette(profile?.silhouette_goal ?? 2);
  const [goalMain, setGoalMain] = useState(asGoal(profile?.goal_main));
  const [goalSecondary, setGoalSecondary] = useState(asGoal(profile?.goal_secondary));
  const [levelsNow, setLevelsNow] = useState({
    fat: profile?.fat_level_now ?? legacyNow.fat,
    muscle: profile?.muscle_level_now ?? legacyNow.muscle,
  });
  const [levelsGoal, setLevelsGoal] = useState({
    fat: profile?.fat_level_goal ?? legacyGoal.fat,
    muscle: profile?.muscle_level_goal ?? legacyGoal.muscle,
  });
  const [zones, setZones] = useState<Zone[]>(
    (profile?.priority_zones ?? []).filter((z): z is Zone => ZONES.includes(z as Zone)),
  );
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!profile) return;
    setSaving(true);
    setSaved(false);
    setError(undefined);
    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        goal_main: goalMain ?? null,
        goal_secondary: goalSecondary ?? null,
        fat_level_now: levelsNow.fat,
        muscle_level_now: levelsNow.muscle,
        fat_level_goal: levelsGoal.fat,
        muscle_level_goal: levelsGoal.muscle,
        priority_zones: zones,
      })
      .eq("user_id", profile.user_id);
    setSaving(false);
    if (updateError) {
      setError(fr.commun.erreurInattendue);
      return;
    }
    await refreshProfile();
    setSaved(true);
  }

  return (
    <main className="ecran">
      <h1>{fr.profilModifier.titre}</h1>

      <section className="reglages__section">
        <h2>{fr.objectifEtape.titre}</h2>
        <p className="champ__aide">{fr.objectifEtape.consigne}</p>
        <GoalCards
          main={goalMain}
          secondary={goalSecondary}
          onChange={(main, secondary) => {
            setGoalMain(main);
            setGoalSecondary(secondary);
          }}
        />
      </section>

      <section className="reglages__section">
        <h2>{fr.silhouette.aujourdHui}</h2>
        <SilhouetteSliders sex={sex} value={levelsNow} onChange={setLevelsNow} />
      </section>

      <section className="reglages__section">
        <h2>{fr.silhouette.monObjectif}</h2>
        <SilhouetteSliders sex={sex} value={levelsGoal} onChange={setLevelsGoal} />
        <p role="status">{fr.silhouette.resume(describeGoalGap(levelsNow, levelsGoal))}</p>
        <p className="champ__aide">{fr.silhouette.prudence}</p>
      </section>

      <section className="reglages__section">
        <h2>{fr.zonesEtape.titre}</h2>
        <p className="champ__aide">{fr.zonesEtape.consigne}</p>
        <BodyMap
          sex={sex}
          selected={zones}
          maxReached={zones.length >= 3}
          onToggle={(zone) =>
            setZones(zones.includes(zone) ? zones.filter((z) => z !== zone) : [...zones, zone])
          }
        />
      </section>

      {error && (
        <p className="formulaire__erreur" role="alert">
          {error}
        </p>
      )}
      {saved && <p role="status">{fr.profilModifier.enregistre}</p>}
      <button className="bouton" type="button" disabled={saving} onClick={() => void save()}>
        {fr.commun.enregistrer}
      </button>
      <Link className="lien" to="/profil">
        {fr.commun.retour}
      </Link>
    </main>
  );
}
