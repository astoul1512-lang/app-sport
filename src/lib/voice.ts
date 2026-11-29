// Annonces vocales de séance (synthèse du téléphone, en français).
// Piège iOS (CLAUDE.md) : un premier speak() doit partir dans le geste
// utilisateur du bouton « Démarrer » pour débloquer la synthèse.

function available(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function unlockVoice(): void {
  if (!available()) return;
  const silent = new SpeechSynthesisUtterance("");
  silent.volume = 0;
  window.speechSynthesis.speak(silent);
}

export function speak(text: string, enabled: boolean): void {
  if (!enabled || !available()) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "fr-FR";
  utterance.rate = 1.05;
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if (available()) window.speechSynthesis.cancel();
}
