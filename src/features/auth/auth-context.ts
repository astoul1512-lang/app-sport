import { createContext, useContext } from "react";
import type { Session } from "@supabase/supabase-js";
import type { Tables } from "../../lib/database.types";

export type AuthValue = {
  // ready = session initiale ET profil chargés : les gardes attendent ce signal.
  ready: boolean;
  session: Session | null;
  profile: Tables<"profiles"> | null;
  refreshProfile: () => Promise<void>;
};

export const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth doit être utilisé sous <AuthProvider>");
  }
  return value;
}
