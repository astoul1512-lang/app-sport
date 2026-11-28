import { expect, test } from "@playwright/test";

test("la page d'accueil s'affiche avec le nom, l'accroche et la version", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("App Sport");
  await expect(page.getByText("Séances guidées, course et progression.")).toBeVisible();
  await expect(page.getByText(/^Version /)).toBeVisible();
});

test("la page est installable : manifeste et icône Apple présents", async ({ page }) => {
  await page.goto("/");

  const manifest = page.locator('link[rel="manifest"]');
  await expect(manifest).toHaveAttribute("href", /manifest\.webmanifest$/);

  const appleIcon = page.locator('link[rel="apple-touch-icon"]');
  await expect(appleIcon).toHaveAttribute("href", /apple-touch-icon\.png$/);
});
