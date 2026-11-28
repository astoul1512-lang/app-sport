import type { Session } from "@supabase/supabase-js";
import { resolveDestination, type Destination } from "../../domain/navigation";

export const DESTINATION_PATHS: Record<Destination, string> = {
  auth: "/bienvenue",
  onboarding: "/onboarding",
  home: "/accueil",
};

export function currentDestination(
  session: Session | null,
  onboardingCompletedAt: string | null | undefined,
): Destination {
  return resolveDestination({
    hasSession: session != null,
    onboardingDone: onboardingCompletedAt != null,
  });
}
