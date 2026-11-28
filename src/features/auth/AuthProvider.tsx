import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import type { Tables } from "../../lib/database.types";
import { AuthContext, type AuthValue } from "./auth-context";

type ProfileState = { loaded: boolean; row: Tables<"profiles"> | null };

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileState>({ loaded: false, row: null });

  const loadProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) {
      // Hors connexion ou erreur passagère : on garde le dernier profil connu
      // pour ne pas renvoyer un utilisateur déjà onboardé vers l'onboarding
      // (spec compte §1 : l'app doit fonctionner hors connexion avec une session).
      setProfile((previous) => ({ loaded: true, row: previous.row }));
      return;
    }
    setProfile({ loaded: true, row: data });
  }, []);

  useEffect(() => {
    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setSessionLoaded(true);
      if (data.session) {
        void loadProfile(data.session.user.id);
      } else {
        setProfile({ loaded: true, row: null });
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      if (event === "PASSWORD_RECOVERY") {
        void navigate("/nouveau-mot-de-passe");
      }
      // setTimeout : ne jamais appeler d'autres fonctions Supabase directement
      // dans ce callback (risque d'interblocage documenté par supabase-js).
      if (newSession) {
        setProfile((previous) => ({ ...previous, loaded: false }));
        setTimeout(() => void loadProfile(newSession.user.id), 0);
      } else {
        setProfile({ loaded: true, row: null });
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadProfile, navigate]);

  const refreshProfile = useCallback(async () => {
    if (session) await loadProfile(session.user.id);
  }, [session, loadProfile]);

  const value = useMemo<AuthValue>(
    () => ({
      ready: sessionLoaded && profile.loaded,
      session,
      profile: profile.row,
      refreshProfile,
    }),
    [sessionLoaded, session, profile, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
