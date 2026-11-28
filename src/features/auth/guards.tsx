import { Navigate, Outlet } from "react-router-dom";
import type { Destination } from "../../domain/navigation";
import { fr } from "../../i18n/fr";
import { useAuth } from "./auth-context";
import { currentDestination, DESTINATION_PATHS } from "./destinations";

function LoadingScreen() {
  return (
    <main className="ecran ecran--centre">
      <p role="status">{fr.commun.chargement}</p>
    </main>
  );
}

// Route gardée : ne rend ses enfants que si l'état de session mène bien à `allow`,
// sinon redirige vers le bon écran (règle dans src/domain/navigation.ts).
export function GuardedRoutes({ allow }: { allow: Destination }) {
  const { ready, session, profile } = useAuth();
  if (!ready) return <LoadingScreen />;
  const destination = currentDestination(session, profile?.onboarding_completed_at);
  if (destination !== allow) {
    return <Navigate to={DESTINATION_PATHS[destination]} replace />;
  }
  return <Outlet />;
}

// Point d'entrée « / » : envoie simplement vers le bon écran.
export function RootRedirect() {
  const { ready, session, profile } = useAuth();
  if (!ready) return <LoadingScreen />;
  const destination = currentDestination(session, profile?.onboarding_completed_at);
  return <Navigate to={DESTINATION_PATHS[destination]} replace />;
}
