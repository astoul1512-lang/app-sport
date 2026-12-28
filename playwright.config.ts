import { defineConfig, devices } from "@playwright/test";

const iphone = devices["iPhone 13"];
// PW_CHROMIUM : utiliser un Chromium déjà installé sur la machine.
const executablePath = process.env.PW_CHROMIUM;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Sous la limite du job, pour obtenir un rapport plutôt qu'une coupure muette.
  globalTimeout: process.env.CI ? 480_000 : 0,
  reporter: process.env.CI ? [["list"], ["github"]] : [["list"]],
  use: {
    baseURL: "http://localhost:4173",
    trace: "on-first-retry",
    // Sans ça, le service worker court-circuite le faux serveur des tests.
    serviceWorkers: "block",
  },
  projects: [
    ...(executablePath ? [] : [{ name: "mobile-webkit", use: { ...iphone } }]),
    {
      name: "mobile-chromium",
      use: {
        ...iphone,
        defaultBrowserType: "chromium" as const,
        ...(executablePath ? { launchOptions: { executablePath } } : {}),
      },
    },
  ],
  webServer: {
    command: "pnpm build && pnpm preview --port 4173 --strictPort",
    url: "http://localhost:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      // Aucun vrai appel ne part : e2e/fake-server.ts intercepte tout.
      VITE_SUPABASE_URL: "https://faux.supabase.co",
      VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_factice",
    },
  },
});
