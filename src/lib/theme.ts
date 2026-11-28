export type Theme = "dark" | "light" | "auto";

export function isTheme(value: unknown): value is Theme {
  return value === "dark" || value === "light" || value === "auto";
}

// Le CSS lit cet attribut sur <html> (voir src/styles/global.css).
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}
