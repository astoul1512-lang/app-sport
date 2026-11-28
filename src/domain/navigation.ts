export type Destination = "auth" | "onboarding" | "home";

export type NavigationState = {
  hasSession: boolean;
  onboardingDone: boolean;
};

export function resolveDestination({ hasSession, onboardingDone }: NavigationState): Destination {
  if (!hasSession) return "auth";
  if (!onboardingDone) return "onboarding";
  return "home";
}
