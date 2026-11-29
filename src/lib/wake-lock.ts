// Garde l'écran allumé pendant une séance (et plus tard une course).
// iOS relâche le verrou quand l'app passe en arrière-plan : on le redemande
// au retour (visibilitychange), comme documenté dans CLAUDE.md.

type ReleaseFn = () => void;

export async function keepScreenOn(): Promise<ReleaseFn> {
  if (!("wakeLock" in navigator)) return () => undefined;

  let sentinel: WakeLockSentinel | undefined;
  let active = true;

  async function acquire() {
    try {
      sentinel = await navigator.wakeLock.request("screen");
    } catch {
      // Refus (batterie faible…) : la séance continue sans verrou.
    }
  }

  function onVisible() {
    if (active && document.visibilityState === "visible") void acquire();
  }

  await acquire();
  document.addEventListener("visibilitychange", onVisible);

  return () => {
    active = false;
    document.removeEventListener("visibilitychange", onVisible);
    void sentinel?.release();
  };
}
