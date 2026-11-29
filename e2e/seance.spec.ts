import { expect, test, type Page } from "@playwright/test";

// Lot 2 : une séance guidée complète, du bouton « Démarrer » de l'accueil
// jusqu'à l'enregistrement, en avançant avec « Passer » (le chrono est réel).
const SUPABASE = "https://tgmsumtwkyjotzqsxgjn.supabase.co";

const USER_ID = "00000000-0000-4000-8000-000000000001";
const EMAIL = "adrien@example.com";
const NOW = new Date().toISOString();
const TODAY_NUM = new Date().getDay() === 0 ? 7 : new Date().getDay();

const user = {
  id: USER_ID,
  aud: "authenticated",
  role: "authenticated",
  email: EMAIL,
  email_confirmed_at: NOW,
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: { consent: "true" },
  identities: [],
  created_at: NOW,
  updated_at: NOW,
};

type Row = Record<string, unknown>;

async function mockSupabase(page: Page, state: { sessions: Row[]; setLogs: Row[] }) {
  let nextId = 1;
  await page.route(`${SUPABASE}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const json = (status: number, body: unknown, contentType = "application/json") =>
      route.fulfill({ status, contentType, body: JSON.stringify(body) });

    if (url.pathname === "/auth/v1/token" && method === "POST") {
      return json(200, {
        access_token: "jeton-de-test",
        token_type: "bearer",
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: "refresh-de-test",
        user,
      });
    }
    if (url.pathname === "/auth/v1/user") return json(200, user);

    if (url.pathname === "/rest/v1/profiles" && method === "GET") {
      return json(
        200,
        {
          user_id: USER_ID,
          display_name: "Adrien",
          sex: "male",
          birth_year: 1990,
          height_cm: 180,
          level: "beginner",
          silhouette_now: 2,
          silhouette_goal: 2,
          goal_main: "lose-fat",
          goal_secondary: null,
          fat_level_now: 2,
          muscle_level_now: 2,
          fat_level_goal: 2,
          muscle_level_goal: 2,
          priority_zones: [],
          // Une séance maison de 15 minutes prévue aujourd'hui.
          availability: [{ day: TODAY_NUM, type: "strength", minutes: 15 }],
          equipment: [],
          limitations: null,
          health_screening: {},
          settings: { seance: { voice: false, volume: "coupe", prepSeconds: 5 } },
          consented_at: NOW,
          onboarding_completed_at: NOW,
          created_at: NOW,
          updated_at: NOW,
        },
        "application/vnd.pgrst.object+json",
      );
    }

    if (url.pathname === "/rest/v1/sessions") {
      if (method === "GET") return json(200, state.sessions);
      if (method === "POST") {
        const body = request.postDataJSON() as Row | Row[];
        const rows = (Array.isArray(body) ? body : [body]).map((row) => ({
          id: `session-${nextId++}`,
          completed_at: null,
          skipped_at: null,
          duration_s: null,
          planned_on: null,
          origin: null,
          focus: null,
          ...row,
        }));
        state.sessions.push(...rows);
        return json(201, rows);
      }
      if (method === "PATCH") {
        const idFilter = url.searchParams.get("id")?.replace("eq.", "");
        const patch = request.postDataJSON() as Row;
        for (const row of state.sessions) {
          if (row.id === idFilter) Object.assign(row, patch);
        }
        return json(204, []);
      }
    }

    if (url.pathname === "/rest/v1/set_logs" && method === "POST") {
      const body = request.postDataJSON() as Row | Row[];
      state.setLogs.push(...(Array.isArray(body) ? body : [body]));
      return json(201, []);
    }

    if (url.pathname.startsWith("/rest/v1/")) return json(200, []);
    return json(200, {});
  });
}

test("séance guidée complète depuis l'accueil, enregistrée à la fin", async ({ page }) => {
  const state = { sessions: [] as Row[], setLogs: [] as Row[] };
  await mockSupabase(page, state);

  await page.goto("/");
  await page.getByRole("link", { name: "J'ai déjà un compte" }).click();
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByRole("textbox", { name: "Mot de passe" }).fill("motdepasse1");
  await page.getByRole("button", { name: "Se connecter" }).click();

  // La séance du jour est là, on la démarre.
  await expect(page.getByRole("heading", { name: "Séance du jour" })).toBeVisible();
  await page.getByRole("button", { name: "Démarrer" }).click();

  // Aperçu : format Circuit dense (15 min), liste d'exercices, puis départ.
  await expect(page.getByRole("heading", { name: "Circuit dense" })).toBeVisible();
  await expect(page.getByText("Exercices")).toBeVisible();
  await page.getByRole("button", { name: "Démarrer" }).click();

  // L'écran de séance tourne : on avance avec « Passer » jusqu'à la fin.
  await expect(page.getByRole("timer")).toBeVisible();
  const passer = page.getByRole("button", { name: "Passer", exact: true });
  for (let i = 0; i < 80; i += 1) {
    if (await page.getByRole("heading", { name: "Séance terminée !" }).isVisible()) break;
    await passer.click();
    await page.waitForTimeout(250);
  }
  await expect(page.getByRole("heading", { name: "Séance terminée !" })).toBeVisible();

  // Enregistrée : la séance planifiée est complétée et les séries tracées.
  await expect
    .poll(() => state.sessions.some((s) => s.completed_at !== null && s.origin === "planned"))
    .toBe(true);
  expect(state.setLogs.length).toBeGreaterThan(0);

  // Retour à l'accueil : la jauge renfo est montée.
  await page.getByRole("link", { name: "Retour à l'accueil" }).click();
  await expect(page.getByText("1 séance sur 2")).toBeVisible();
});
