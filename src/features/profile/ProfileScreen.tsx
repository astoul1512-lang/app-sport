// Onglet Profil : résumé du profil (objectif, silhouettes, zones) et accès
// à la modification du profil et aux réglages.

import { Link } from "react-router-dom";
import { BodySilhouette } from "../../components/BodySilhouette";
import { levelsFromLegacySilhouette } from "../../domain/silhouette";
import { fr } from "../../i18n/fr";
import { useAuth } from "../auth/auth-context";

type GoalKey = keyof typeof fr.objectifs;
type ZoneKey = keyof typeof fr.onboarding.etape2.zonesListe;

function goalLabel(goal: string | null): string | undefined {
  return goal && goal in fr.objectifs ? fr.objectifs[goal as GoalKey].titre : undefined;
}

export function ProfileScreen() {
  const { profile } = useAuth();
  const sex = profile?.sex === "female" ? "female" : "male";

  // Nouveaux curseurs si remplis, sinon reprise des anciennes vignettes du lot 1.
  const legacyNow = levelsFromLegacySilhouette(profile?.silhouette_now ?? 2);
  const legacyGoal = levelsFromLegacySilhouette(profile?.silhouette_goal ?? 2);
  const now = {
    fat: profile?.fat_level_now ?? legacyNow.fat,
    muscle: profile?.muscle_level_now ?? legacyNow.muscle,
  };
  const goal = {
    fat: profile?.fat_level_goal ?? legacyGoal.fat,
    muscle: profile?.muscle_level_goal ?? legacyGoal.muscle,
  };

  const goals = [goalLabel(profile?.goal_main ?? null), goalLabel(profile?.goal_secondary ?? null)]
    .filter((label): label is string => label !== undefined)
    .join(" · ");
  const zones = (profile?.priority_zones ?? [])
    .filter((zone): zone is ZoneKey => zone in fr.onboarding.etape2.zonesListe)
    .map((zone) => fr.onboarding.etape2.zonesListe[zone]);

  return (
    <main className="ecran">
      <h1>
        {profile?.display_name?.trim()
          ? fr.accueil.bonjour(profile.display_name.trim())
          : fr.profilOnglet.titre}
      </h1>

      <section className="reglages__section">
        <h2>{fr.profilOnglet.objectif}</h2>
        <p className="app__accroche">{goals || fr.profilOnglet.sansObjectif}</p>
      </section>

      <section className="reglages__section">
        <h2>{fr.profilOnglet.silhouettes}</h2>
        <div className="silhouettes-duo">
          <figure>
            <BodySilhouette sex={sex} fat={now.fat} muscle={now.muscle} width={100} />
            <figcaption>{fr.silhouette.aujourdHui}</figcaption>
          </figure>
          <figure>
            <BodySilhouette sex={sex} fat={goal.fat} muscle={goal.muscle} width={100} />
            <figcaption>{fr.silhouette.monObjectif}</figcaption>
          </figure>
        </div>
      </section>

      <section className="reglages__section">
        <h2>{fr.profilOnglet.zones}</h2>
        <p className="app__accroche">{zones.join(" · ") || fr.profilOnglet.sansZones}</p>
      </section>

      <Link className="bouton" to="/profil/modifier">
        {fr.profilOnglet.modifier}
      </Link>
      <Link className="bouton bouton--secondaire" to="/reglages">
        {fr.profilOnglet.reglages}
      </Link>
    </main>
  );
}
