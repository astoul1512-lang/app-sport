import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { fr } from "./i18n/fr";

// jsdom n'a pas de service worker : on neutralise l'enregistrement PWA.
const etatMiseAJour = { needRefresh: false };
const updateServiceWorker = vi.fn();

vi.mock("virtual:pwa-register/react", () => ({
  useRegisterSW: () => ({
    needRefresh: [etatMiseAJour.needRefresh, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker,
  }),
}));

// Pas de vraie connexion Supabase dans les tests : client simulé, sans session.
vi.mock("./lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
      onAuthStateChange: () => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      }),
    },
  },
  siteUrl: () => "http://localhost/",
}));

beforeEach(() => {
  etatMiseAJour.needRefresh = false;
  updateServiceWorker.mockReset();
  window.location.hash = "";
});

describe("App", () => {
  it("sans session, affiche l'accueil non connecté avec les deux boutons", async () => {
    render(<App />);

    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("App Sport");
    expect(screen.getByText(fr.app.accroche)).toBeInTheDocument();
    expect(screen.getByText(/^Version /)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: fr.bienvenue.creerCompte })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: fr.bienvenue.dejaCompte })).toBeInTheDocument();
  });

  it("ne montre pas la bannière de mise à jour sans nouvelle version", async () => {
    render(<App />);

    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByText(fr.miseAJour.disponible)).not.toBeInTheDocument();
  });

  it("montre la bannière quand une nouvelle version est prête, et le bouton recharge", async () => {
    etatMiseAJour.needRefresh = true;
    const utilisateur = userEvent.setup();
    render(<App />);

    expect(await screen.findByText(fr.miseAJour.disponible)).toBeInTheDocument();

    await utilisateur.click(screen.getByRole("button", { name: fr.miseAJour.recharger }));
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });
});
