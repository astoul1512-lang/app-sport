import { expect, test, type Page } from "@playwright/test";

// Tests du lot 1 bis (docs/SPEC-AJUSTEMENTS-1.md §5). Supabase est simulé,
// avec une petite mémoire pour la table sessions : la matérialisation de la
// semaine, l'ajout au planning et la déclaration d'activité fonctionnent.
const SUPABASE = "https://tgmsumtwkyjotzqsxgjn.supabase.co";

const USER_ID = "00000000-0000-4000-8000-000000000001";
const EMAIL = "adrien@example.com";
const NOW = new Date().toISOString();

// Jour de la semaine au moment du test (1 = lundi … 7 = dimanche) : les
// scénarios planifient une séance « aujourd'hui » pour rester stables.
const TODAY_NUM = new Date().getDay() === 0 ? 7 : new Date().getDay();
const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const TODAY_NAME = JOURS[TODAY_NUM - 1] ?? "Lundi";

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

type SessionRow = Record<string, unknown>;

type MockState = {
  onboarded: boolean;
  availability: unknown;
  sessions: SessionRow[];
};

function profileRow(state: MockState) {
  return {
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
    fat_level_now: 3,
    muscle_level_now: 1,
    fat_level_goal: 1,
    muscle_level_goal: 2,
    priority_zones: ["ventre"],
    availability: state.availability,
    equipment: [],
    limitations: null,
    health_screening: {},
    settings: {},
    consented_at: NOW,
    onboarding_completed_at: state.onboarded ? NOW : null,
    created_at: NOW,
    updated_at: NOW,
  };
}

async function mockSupabase(page: Page, state: MockState) {
  let nextId = 1;
  await page.route(`${SUPABASE}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();
    const json = (status: number, body: unknown, contentType = "application/json") =>
      route.fulfill({ status, contentType, body: JSON.stringify(body) });

    if (path === "/auth/v1/token" && method === "POST") {
      return json(200, {
        access_token: "jeton-de-test",
        token_type: "bearer",
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: "refresh-de-test",
        user,
      });
    }
    if (path === "/auth/v1/user") return json(200, user);
    if (path === "/auth/v1/logout") return route.fulfill({ status: 204, body: "" });

    if (path === "/rest/v1/profiles") {
      if (method === "GET") {
        return json(200, profileRow(state), "application/vnd.pgrst.object+json");
      }
      if (method === "POST" || method === "PATCH") {
        state.onboarded = true;
        const body = request.postDataJSON() as Record<string, unknown>;
        if (body.availability !== undefined) state.availability = body.availability;
        return json(201, [profileRow(state)]);
      }
    }

    if (path === "/rest/v1/sessions") {
      if (method === "GET") {
        // L'app filtre par planned_on (gte/lte) : toutes les données du mock
        // sont dans la semaine courante, on rend tout.
        return json(200, state.sessions);
      }
      if (method === "POST") {
        const body = request.postDataJSON() as SessionRow | SessionRow[];
        const rows = (Array.isArray(body) ? body : [body]).map((row) => ({
          id: `session-${nextId++}`,
          program_id: null,
          started_at: null,
          completed_at: null,
          skipped_at: null,
          rpe: null,
          activity_type: null,
          notes: null,
          origin: null,
          focus: null,
          planned_on: null,
          duration_s: null,
          created_at: NOW,
          ...row,
        }));
        state.sessions.push(...rows);
        return json(201, rows);
      }
      if (method === "PATCH") {
        const idFilter = url.searchParams.get("id")?.replace("eq.", "");
        const patch = request.postDataJSON() as Record<string, unknown>;
        for (const row of state.sessions) {
          if (row.id === idFilter) Object.assign(row, patch);
        }
        return json(204, []);
      }
    }

    if (path === "/rest/v1/measurements" && method === "POST") return json(201, []);
    if (path.startsWith("/rest/v1/")) return json(200, []);
    return json(200, {});
  });
}

async function seConnecter(page: Page) {
  await page.goto("/");
  await page.getByRole("link", { name: "J'ai déjà un compte" }).click();
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByRole("textbox", { name: "Mot de passe" }).fill("motdepasse1");
  await page.getByRole("button", { name: "Se connecter" }).click();
}

function nav(page: Page) {
  return page.getByRole("navigation", { name: "Navigation principale" });
}

test("onboarding complet : objectif, curseurs, zones, planning, puis accueil planifié", async ({
  page,
}) => {
  const state: MockState = { onboarded: false, availability: [], sessions: [] };
  await mockSupabase(page, state);
  await seConnecter(page);

  // Étape 1 : informations de base.
  await page.getByLabel("Prénom").fill("Adrien");
  await page.getByLabel("Année de naissance").fill("1990");
  await page.getByLabel("Taille (cm)", { exact: true }).fill("180");
  await page.getByLabel("Poids (kg)").fill("75");
  await page.getByLabel("Tour de taille (cm)").fill("85");
  await page.getByRole("button", { name: "Continuer" }).click();

  // Étape 2 : objectif principal en cartes.
  await expect(page.getByRole("heading", { name: "Ton objectif" })).toBeVisible();
  await page.getByRole("button", { name: /Perdre du gras/ }).click();
  await page.getByRole("button", { name: "Continuer" }).click();

  // Curseurs « Aujourd'hui » puis « Mon objectif ».
  await expect(
    page.getByRole("heading", { name: "Règle ta silhouette d'aujourd'hui" }),
  ).toBeVisible();
  await page.getByLabel("Masse grasse").fill("3");
  await page.getByLabel("Muscle").fill("1");
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(
    page.getByRole("heading", { name: "Règle la silhouette que tu vises" }),
  ).toBeVisible();
  await page.getByLabel("Masse grasse").fill("1");
  await page.getByLabel("Muscle").fill("2");
  await page.getByRole("button", { name: "Continuer" }).click();

  // Résumé : les deux silhouettes et la phrase générée.
  await expect(page.getByRole("heading", { name: "Ton cap" })).toBeVisible();
  await expect(
    page.getByText("Tu veux surtout perdre du gras et prendre un peu de muscle."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continuer" }).click();

  // Zones sur la carte du corps (face) : le ventre.
  await expect(page.getByRole("heading", { name: "Tes zones prioritaires" })).toBeVisible();
  await page.getByRole("checkbox", { name: "Ventre et gainage" }).first().click();
  await page.getByRole("button", { name: "Continuer" }).click();

  // Étape 3 : niveau, passée.
  await page.getByRole("button", { name: "Passer cette étape" }).click();

  // Étape 4 : planning par jour — aujourd'hui, en séance maison.
  await expect(page.getByRole("heading", { name: "Tes disponibilités" })).toBeVisible();
  await page.getByRole("button", { name: TODAY_NAME, exact: true }).click();
  await page.getByRole("radio", { name: "Maison sans matériel" }).click();
  await page.getByRole("button", { name: "Terminer" }).click();

  // Accueil : barre de navigation, bulles d'aide, semaine planifiée.
  await expect(page.getByRole("heading", { name: /^Bonjour/ })).toBeVisible();
  await expect(nav(page)).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Ta séance du jour" })).toBeVisible();
  await page.getByRole("button", { name: "Passer l'aide" }).click();
  await expect(page.getByText(`${TODAY_NAME} : prévu`)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Séance du jour" })).toBeVisible();
  await expect(page.getByText(/Maison sans matériel · 30 min/)).toBeVisible();
});

test("ajouter une séance maison 20 min haut du corps au planning", async ({ page }) => {
  const state: MockState = { onboarded: true, availability: [], sessions: [] };
  await mockSupabase(page, state);
  await seConnecter(page);

  await expect(page.getByRole("heading", { name: "Bonjour Adrien" })).toBeVisible();
  await page.getByRole("link", { name: "+ Ajouter une séance" }).click();

  await page.getByRole("button", { name: "Maison sans matériel" }).click();
  await page.getByRole("radio", { name: "20 min" }).click();
  await page.getByRole("radio", { name: "Haut du corps" }).click();

  // L'aperçu montre les zones sur la carte du corps.
  await expect(page.getByText("Zones travaillées")).toBeVisible();

  await page.getByRole("button", { name: "Ajouter au planning" }).click();
  await page.getByRole("button", { name: TODAY_NAME, exact: true }).click();
  await expect(page.getByText("Séance ajoutée au planning.")).toBeVisible();

  await page.getByRole("main").getByRole("link", { name: "Accueil" }).click();
  await expect(page.getByText(`${TODAY_NAME} : prévu`)).toBeVisible();
  await expect(page.getByText(/Maison sans matériel · 20 min/)).toBeVisible();
});

test("déclarer une activité fait monter la jauge cardio", async ({ page }) => {
  const state: MockState = { onboarded: true, availability: [], sessions: [] };
  await mockSupabase(page, state);
  await seConnecter(page);

  // Jauges à zéro au départ.
  await expect(page.getByText("0 min sur 150")).toBeVisible();

  await nav(page).getByRole("link", { name: "Séances" }).click();
  await page.getByRole("link", { name: "J'ai déjà fait une activité" }).click();
  await page.getByLabel("Sport").fill("Vélo");
  await page.getByLabel("Durée (minutes)").fill("30");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Activité enregistrée", { exact: false })).toBeVisible();

  await page.getByRole("main").getByRole("link", { name: "Accueil" }).click();
  await expect(page.getByText("30 min sur 150")).toBeVisible();
});

test("chaque onglet de la barre ouvre un écran", async ({ page }) => {
  const state: MockState = { onboarded: true, availability: [], sessions: [] };
  await mockSupabase(page, state);
  await seConnecter(page);

  await nav(page).getByRole("link", { name: "Séances" }).click();
  await expect(page.getByRole("heading", { name: "Séances" })).toBeVisible();
  await nav(page).getByRole("link", { name: "Courir" }).click();
  await expect(page.getByRole("heading", { name: "Courir" })).toBeVisible();
  await nav(page).getByRole("link", { name: "Progrès" }).click();
  await expect(page.getByRole("heading", { name: "Progrès" })).toBeVisible();
  await nav(page).getByRole("link", { name: "Profil" }).click();
  await expect(page.getByRole("heading", { name: "Bonjour Adrien" })).toBeVisible();
  await nav(page).getByRole("link", { name: "Accueil" }).click();
  await expect(page.getByRole("heading", { name: "Bonjour Adrien" })).toBeVisible();
});
