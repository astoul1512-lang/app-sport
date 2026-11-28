import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { fr } from "./i18n/fr";

// jsdom n'a pas de service worker : on neutralise l'enregistrement PWA.
vi.mock("virtual:pwa-register/react", () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}));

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
});
