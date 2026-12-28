import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
if (!url || !key) {
  throw new Error(
    "VITE_SUPABASE_URL et VITE_SUPABASE_PUBLISHABLE_KEY manquent : voir .env.example.",
  );
}

export const supabase = createClient(url, key);
export const BUCKET = "manga";
export const siteUrl = () => window.location.origin + import.meta.env.BASE_URL;
