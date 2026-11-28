import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import type { Tables } from "../../lib/database.types";
import { AuthContext, type AuthValue } from "./auth-context";

type ProfileRow = Tables<"profiles">;
type ProfileState = { loaded: boolean; row: ProfileRow | null };

// Copie locale du dernier profil chargé : sans elle, un démarrage hors
// connexion renverrait un utilisateur déjà inscrit vers l'onboarding
// (spec compte §1). Remplacée par Dexie au lot de synchronisation.
const PROFILE_CACHE_PREFIX = "app-sport-profil-";

function readCachedProfile(userId: string): ProfileRow | null {
  try {
    const raw = localStorage.getItem(PROFILE_CACHE_PREFIX + userId);
    return raw ? (JSON.parse(raw) as ProfileRow) : null;
  } catch {
    return null;
  }
}

function writeCachedProfile(userId: string, row: ProfileRow | null): void {
  try {
    if (row) {
      localStorage.setItem(PROFILE_CACHE_PREFIX + userId, JSON.stringify(row));
    } else {
      localStorage.removeItem(PROFILE_CACHE_PREFIX + userId);
    }
  } catch {
    // Stockage indisponible (navigation privée…) : on vit sans cache.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileState>({ loaded: false, row: null });
  // Utilisateur dont le profil affiché est (ou sera) celui chargé.
  const userIdRef = useRef<string | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) {
      // Hors connexion ou erreur passagère : dernier profil connu (en mémoire
      // ou en cache local), pour ne pas renvoyer vers l'onboarding à tort.
      setProfile((previous) => ({
        loaded: true,
        row: previous.row ?? readCachedProfile(userId),
      }));
      return;
    }
    writeCachedProfile(userId, data);
    setProfile({ loaded: true, row: data });
  }, []);

  useEffect(() => {
    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      userIdRef.current = data.session?.user.id ?? null;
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
      if (newSession) {
        // Nouvel utilisateur : repasser par l'écran de chargement.
        // Même utilisateur (onglet qui reprend le focus, jeton rafraîchi) :
        // rechargement silencieux, sans démonter l'écran ni vider un
        // formulaire en cours.
        if (userIdRef.current !== newSession.user.id) {
          userIdRef.current = newSession.user.id;
          setProfile({ loaded: false, row: null });
        }
        // setTimeout : ne jamais appeler d'autres fonctions Supabase directement
        // dans ce callback (risque d'interblocage documenté par supabase-js).
        setTimeout(() => void loadProfile(newSession.user.id), 0);
      } else {
        // Déconnexion : on efface aussi la copie locale du profil.
        if (userIdRef.current) writeCachedProfile(userIdRef.current, null);
        userIdRef.current = null;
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
