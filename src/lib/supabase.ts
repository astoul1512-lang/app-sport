import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error(
    "VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY manquent : copier .env.example vers .env et renseigner la clé publishable.",
  );
}

export const supabase = createClient<Database>(url, key);

// URL de base de l'app (prod : https://…/app-sport/, dev : http://localhost:5173/) :
// c'est là que les liens des emails Supabase doivent rediriger.
export function siteUrl(): string {
  return window.location.origin + import.meta.env.BASE_URL;
}
