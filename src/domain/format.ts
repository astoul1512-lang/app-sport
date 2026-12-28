export function formatBytes(n: number): string {
  if (n < 1e6) return `${Math.max(0, Math.round(n / 1e3))} Ko`;
  if (n < 1e9) return `${Math.round(n / 1e6)} Mo`;
  return `${(n / 1e9).toFixed(1).replace(".", ",")} Go`;
}

export function formatDuration(seconds: number): string {
  const min = Math.round(seconds / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return min % 60 ? `${h} h ${String(min % 60).padStart(2, "0")}` : `${h} h`;
}

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("fr-FR")} ${n > 1 ? many : one}`;
