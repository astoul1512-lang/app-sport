import { defineConfig, devices } from "@playwright/test";

// Tests de bout en bout sur viewport mobile 390×844 (CLAUDE.md),
// sur le build de production servi par `vite preview`.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["list"], ["github"]] : [["list"]],
  use: {
    baseURL: "http://localhost:4173",
    trace: "on-first-retry",
    // Sans ça, le service worker de la PWA court-circuite les mocks réseau.
    serviceWorkers: "block",
  },
  projects: [
    {
      name: "mobile-webkit",
      use: { ...devices["iPhone 13"] },
    },
    {
      name: "mobile-chromium",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
  ],
  webServer: {
    command: "pnpm build && pnpm preview --port 4173 --strictPort",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      // Les tests E2E simulent tout le réseau Supabase : URL réelle pour que
      // les mocks l'interceptent, clé factice (aucun vrai appel ne part).
      VITE_SUPABASE_URL: "https://tgmsumtwkyjotzqsxgjn.supabase.co",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_factice_pour_les_tests",
    },
  },
});
