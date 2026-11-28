export const RESEND_DELAY_S = 60;

// Temps restant calculé depuis des horodatages (performance.now()),
// jamais en décrémentant un compteur : pas de dérive.
export function resendRemainingSeconds(
  sentAtMs: number,
  nowMs: number,
  delayS: number = RESEND_DELAY_S,
): number {
  const elapsedMs = nowMs - sentAtMs;
  const remainingMs = delayS * 1000 - elapsedMs;
  return Math.max(0, Math.ceil(remainingMs / 1000));
}
