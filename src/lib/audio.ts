// Bips de séance. Piège iOS (CLAUDE.md) : l'AudioContext doit être créé
// dans le geste utilisateur du bouton « Démarrer », jamais avant.

let context: AudioContext | undefined;

export type BeepVolume = "coupe" | "moyen" | "fort";

const GAIN: Record<BeepVolume, number> = { coupe: 0, moyen: 0.3, fort: 0.8 };

// À appeler dans le handler du bouton « Démarrer ».
export function unlockAudio(): void {
  if (typeof AudioContext === "undefined") return;
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
}

export function beep(volume: BeepVolume, frequency = 880, durationS = 0.12): void {
  if (!context || GAIN[volume] === 0) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(GAIN[volume], context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + durationS);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  oscillator.stop(context.currentTime + durationS);
}

// Décompte 3-2-1 : bip aigu sur le « top » final.
export function countBeep(volume: BeepVolume, isLast: boolean): void {
  beep(volume, isLast ? 1320 : 880, isLast ? 0.25 : 0.12);
}
