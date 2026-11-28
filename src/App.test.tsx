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

beforeEach(() => {
  etatMiseAJour.needRefresh = false;
  updateServiceWorker.mockReset();
});

describe("App", () => {
  it("affiche le nom de l'app, l'accroche et la version", () => {
    render(<App />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("App Sport");
    expect(screen.getByText(fr.app.accroche)).toBeInTheDocument();
    expect(screen.getByText(/^Version /)).toBeInTheDocument();
  });

  it("ne montre pas la bannière de mise à jour sans nouvelle version", () => {
    render(<App />);

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("montre la bannière quand une nouvelle version est prête, et le bouton recharge", async () => {
    etatMiseAJour.needRefresh = true;
    const utilisateur = userEvent.setup();
    render(<App />);

    expect(screen.getByRole("status")).toHaveTextContent(fr.miseAJour.disponible);

    await utilisateur.click(screen.getByRole("button", { name: fr.miseAJour.recharger }));
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });
});
