import { expect, test, type Page } from "@playwright/test";

// Tous les appels Supabase sont simulés : aucun vrai email, aucune vraie donnée
// (spec compte §6). L'URL correspond à celle injectée dans playwright.config.ts.
const SUPABASE = "https://tgmsumtwkyjotzqsxgjn.supabase.co";

const USER_ID = "00000000-0000-4000-8000-000000000001";
const EMAIL = "adrien@example.com";
const NOW = new Date().toISOString();

const user = {
  id: USER_ID,
  aud: "authenticated",
  role: "authenticated",
  email: EMAIL,
  email_confirmed_at: NOW,
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: { consent: "true" },
  identities: [
    {
      identity_id: "11111111-1111-4111-8111-111111111111",
      id: USER_ID,
      user_id: USER_ID,
      provider: "email",
      identity_data: { email: EMAIL },
      created_at: NOW,
      updated_at: NOW,
    },
  ],
  created_at: NOW,
  updated_at: NOW,
};

function sessionBody() {
  return {
    access_token: "jeton-de-test",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: "refresh-de-test",
    user,
  };
}

function profileRow(onboardingDone: boolean) {
  return {
    user_id: USER_ID,
    display_name: "Adrien",
    sex: "male",
    birth_year: 1990,
    height_cm: 180,
    level: "beginner",
    silhouette_now: 2,
    silhouette_goal: 2,
    priority_zones: [],
    availability: {},
    equipment: [],
    limitations: null,
    health_screening: {},
    settings: {},
    consented_at: NOW,
    onboarding_completed_at: onboardingDone ? NOW : null,
    created_at: NOW,
    updated_at: NOW,
  };
}

// Simule l'API Supabase. `state.onboarded` évolue quand l'app enregistre
// le profil de fin d'onboarding (upsert sur /rest/v1/profiles).
async function mockSupabase(page: Page, state: { onboarded: boolean }) {
  await page.route(`${SUPABASE}/**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    const json = (status: number, body: unknown, contentType = "application/json") =>
      route.fulfill({ status, contentType, body: JSON.stringify(body) });

    if (path === "/auth/v1/signup" && method === "POST") {
      // Confirmation d'email activée : Supabase renvoie l'utilisateur sans session.
      return json(200, { ...user, email_confirmed_at: null, confirmation_sent_at: NOW });
    }
    if (path === "/auth/v1/token" && method === "POST") {
      return json(200, sessionBody());
    }
    if (path === "/auth/v1/user") {
      return json(200, user);
    }
    if (path === "/auth/v1/recover" || path === "/auth/v1/resend") {
      return json(200, {});
    }
    if (path === "/auth/v1/logout") {
      return route.fulfill({ status: 204, body: "" });
    }

    if (path === "/rest/v1/profiles") {
      if (method === "GET") {
        // maybeSingle() attend un objet seul (en-tête Accept vnd.pgrst.object+json).
        return json(200, profileRow(state.onboarded), "application/vnd.pgrst.object+json");
      }
      if (method === "POST") {
        state.onboarded = true;
        return json(201, [profileRow(true)]);
      }
      return json(204, []);
    }
    if (path === "/rest/v1/measurements" && method === "POST") {
      return json(201, []);
    }
    if (path.startsWith("/rest/v1/")) {
      return json(200, []);
    }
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

test("inscription : formulaire, consentement, puis écran de confirmation d'email", async ({
  page,
}) => {
  await mockSupabase(page, { onboarded: false });
  await page.goto("/");

  await page.getByRole("link", { name: "Créer un compte" }).click();
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByRole("textbox", { name: "Mot de passe" }).fill("motdepasse1");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Créer mon compte" }).click();

  await expect(page.getByRole("heading", { name: "Confirme ton email" })).toBeVisible();
  await expect(page.getByText(EMAIL, { exact: false })).toBeVisible();
  // Bouton « Renvoyer » bloqué 60 s après l'envoi.
  await expect(page.getByRole("button", { name: /Renvoyer l'email \(\d+ s\)/ })).toBeDisabled();
});

test("connexion d'un compte sans profil : onboarding complet jusqu'à l'accueil", async ({
  page,
}) => {
  await mockSupabase(page, { onboarded: false });
  await seConnecter(page);

  // Étape 1 : informations de base, toutes requises.
  await expect(page.getByRole("heading", { name: "Parle-nous de toi" })).toBeVisible();
  await page.getByLabel("Prénom").fill("Adrien");
  await page.getByLabel("Année de naissance").fill("1990");
  await page.getByLabel("Taille (cm)", { exact: true }).fill("180");
  await page.getByLabel("Poids (kg)").fill("75");
  await page.getByLabel("Tour de taille (cm)").fill("85");
  await page.getByRole("button", { name: "Continuer" }).click();

  // Étape 2 (objectif, curseurs, résumé, zones) et étape 3 : passables.
  await expect(page.getByRole("heading", { name: "Ton objectif" })).toBeVisible();
  await page.getByRole("button", { name: "Passer cette étape" }).click();
  await expect(
    page.getByRole("heading", { name: "Règle ta silhouette d'aujourd'hui" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Passer cette étape" }).click();
  await expect(
    page.getByRole("heading", { name: "Règle la silhouette que tu vises" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Passer cette étape" }).click();
  await expect(page.getByRole("heading", { name: "Ton cap" })).toBeVisible();
  await page.getByRole("button", { name: "Passer cette étape" }).click();
  await expect(page.getByRole("heading", { name: "Tes zones prioritaires" })).toBeVisible();
  await page.getByRole("button", { name: "Passer cette étape" }).click();
  await expect(page.getByRole("heading", { name: "Ton niveau" })).toBeVisible();
  await page.getByRole("button", { name: "Passer cette étape" }).click();

  // Étape 4 : terminer enregistre le profil puis ouvre l'accueil.
  await expect(page.getByRole("heading", { name: "Tes disponibilités" })).toBeVisible();
  await page.getByRole("button", { name: "Terminer" }).click();
  await expect(page.getByRole("heading", { name: /^Bonjour/ })).toBeVisible();
});

test("connexion puis déconnexion depuis les réglages", async ({ page }) => {
  await mockSupabase(page, { onboarded: true });
  await seConnecter(page);

  await expect(page.getByRole("heading", { name: "Bonjour Adrien" })).toBeVisible();
  // Les réglages se rejoignent désormais par l'onglet Profil.
  await page
    .getByRole("navigation", { name: "Navigation principale" })
    .getByRole("link", { name: "Profil" })
    .click();
  await page.getByRole("link", { name: "Réglages" }).click();
  await page.getByRole("button", { name: "Se déconnecter" }).click();

  await expect(page.getByRole("link", { name: "Créer un compte" })).toBeVisible();
});

test("mot de passe oublié : même message, que le compte existe ou non", async ({ page }) => {
  await mockSupabase(page, { onboarded: true });
  await page.goto("/");

  await page.getByRole("link", { name: "J'ai déjà un compte" }).click();
  await page.getByRole("link", { name: "Mot de passe oublié ?" }).click();
  // L'écran Connexion a aussi un champ Email : attendre le nouvel écran
  // avant de remplir, sinon la saisie part dans l'ancien champ.
  await expect(page.getByRole("heading", { name: "Mot de passe oublié" })).toBeVisible();
  await page.getByLabel("Email").fill(EMAIL);
  await page.getByRole("button", { name: "Envoyer le lien" }).click();

  await expect(page.getByText(/Si un compte existe avec cet email/)).toBeVisible();
});
