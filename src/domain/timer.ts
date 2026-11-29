// Position dans une suite d'étapes minutées. Le temps écoulé vient de
// performance.now() côté écran : jamais de compteur décrémenté, donc pas de
// dérive (piège iOS documenté dans CLAUDE.md).

export type TimerStep = { seconds: number };

export function totalSeconds(steps: TimerStep[]): number {
  return steps.reduce((sum, step) => sum + step.seconds, 0);
}

export type TimerPosition = {
  index: number;
  remaining: number;
  done: boolean;
};

export function locate(steps: TimerStep[], elapsedSeconds: number): TimerPosition {
  let start = 0;
  for (let index = 0; index < steps.length; index += 1) {
    const step = steps[index];
    if (!step) break;
    const end = start + step.seconds;
    if (elapsedSeconds < end) {
      return { index, remaining: end - Math.max(elapsedSeconds, start), done: false };
    }
    start = end;
  }
  return { index: Math.max(0, steps.length - 1), remaining: 0, done: true };
}

// « +15 s » : rallonge une étape sans muter la liste d'origine.
export function extendStep<T extends TimerStep>(steps: T[], index: number, seconds: number): T[] {
  return steps.map((step, i) =>
    i === index ? { ...step, seconds: step.seconds + seconds } : step,
  );
}
