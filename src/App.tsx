import { useEffect } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { useRegisterSW } from "virtual:pwa-register/react";
import { fr } from "./i18n/fr";
import { applyTheme, isTheme } from "./lib/theme";
import { useAuth } from "./features/auth/auth-context";
import { AuthProvider } from "./features/auth/AuthProvider";
import { GuardedRoutes, RootRedirect } from "./features/auth/guards";
import { WelcomeScreen } from "./features/auth/WelcomeScreen";
import { SignUpScreen } from "./features/auth/SignUpScreen";
import { ConfirmEmailScreen } from "./features/auth/ConfirmEmailScreen";
import { SignInScreen } from "./features/auth/SignInScreen";
import { ForgotPasswordScreen } from "./features/auth/ForgotPasswordScreen";
import { ResetPasswordScreen } from "./features/auth/ResetPasswordScreen";
import { OnboardingScreen } from "./features/onboarding/OnboardingScreen";
import { HomeScreen } from "./features/home/HomeScreen";
import { SettingsScreen } from "./features/settings/SettingsScreen";
import { AppLayout } from "./features/shell/AppLayout";
import { SessionsScreen } from "./features/sessions/SessionsScreen";
import { AddSessionScreen } from "./features/sessions/AddSessionScreen";
import { DeclareActivityScreen } from "./features/sessions/DeclareActivityScreen";
import { SessionScreen } from "./features/seance/SessionScreen";
import { RunScreen } from "./features/run/RunScreen";
import { ProgressScreen } from "./features/progress/ProgressScreen";
import { ProfileScreen } from "./features/profile/ProfileScreen";
import { EditProfileScreen } from "./features/profile/EditProfileScreen";
import { PrivacyPolicyScreen } from "./features/legal/PrivacyPolicyScreen";
import { TermsScreen } from "./features/legal/TermsScreen";
import "./App.css";

function UpdateBanner() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;
  return (
    <div className="maj" role="status">
      <span>{fr.miseAJour.disponible}</span>
      <button className="maj__bouton" onClick={() => void updateServiceWorker(true)}>
        {fr.miseAJour.recharger}
      </button>
    </div>
  );
}

// Applique le thème choisi dans Réglages (profiles.settings.theme) dès que le profil arrive.
function ThemeSync() {
  const { profile } = useAuth();
  useEffect(() => {
    const settings = (profile?.settings ?? {}) as Record<string, unknown>;
    applyTheme(isTheme(settings.theme) ? settings.theme : "dark");
  }, [profile]);
  return null;
}

// HashRouter : GitHub Pages ne sait pas servir une SPA sur des chemins profonds,
// le hash (#/connexion) évite les 404 au rechargement.
export function App() {
  return (
    <HashRouter>
      <UpdateBanner />
      <AuthProvider>
        <ThemeSync />
        <Routes>
          <Route path="/" element={<RootRedirect />} />

          <Route element={<GuardedRoutes allow="auth" />}>
            <Route path="/bienvenue" element={<WelcomeScreen />} />
            <Route path="/inscription" element={<SignUpScreen />} />
            <Route path="/connexion" element={<SignInScreen />} />
            <Route path="/mot-de-passe-oublie" element={<ForgotPasswordScreen />} />
          </Route>

          {/* Accessibles quel que soit l'état de session */}
          <Route path="/confirmation-email" element={<ConfirmEmailScreen />} />
          <Route path="/nouveau-mot-de-passe" element={<ResetPasswordScreen />} />
          <Route path="/confidentialite" element={<PrivacyPolicyScreen />} />
          <Route path="/cgu" element={<TermsScreen />} />

          <Route element={<GuardedRoutes allow="onboarding" />}>
            <Route path="/onboarding" element={<OnboardingScreen />} />
          </Route>

          <Route element={<GuardedRoutes allow="home" />}>
            <Route element={<AppLayout />}>
              <Route path="/accueil" element={<HomeScreen />} />
              <Route path="/seances" element={<SessionsScreen />} />
              <Route path="/courir" element={<RunScreen />} />
              <Route path="/progres" element={<ProgressScreen />} />
              <Route path="/profil" element={<ProfileScreen />} />
              <Route path="/profil/modifier" element={<EditProfileScreen />} />
              <Route path="/ajouter-seance" element={<AddSessionScreen />} />
              <Route path="/declarer-activite" element={<DeclareActivityScreen />} />
              <Route path="/reglages" element={<SettingsScreen />} />
            </Route>
            {/* Plein écran, sans barre d'onglets : on reste concentré sur l'effort. */}
            <Route path="/seance" element={<SessionScreen />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  );
}
