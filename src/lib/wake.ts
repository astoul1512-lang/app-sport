/** Garde l'écran allumé tant qu'au moins un écran le demande. */
let holders = 0;
let lock: WakeLockSentinel | null = null;

async function refresh(): Promise<void> {
  if (holders > 0 && !lock && document.visibilityState === "visible" && "wakeLock" in navigator) {
    try {
      const got = await navigator.wakeLock.request("screen");
      if (holders === 0) return void got.release();
      lock = got;
      got.addEventListener("release", () => (lock = null));
    } catch {
      // Batterie faible ou refus du système : sans gravité.
    }
  } else if (holders === 0 && lock) {
    void lock.release();
  }
}
document.addEventListener("visibilitychange", () => void refresh());

export function holdAwake(): () => void {
  holders++;
  void refresh();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders--;
    void refresh();
  };
}
