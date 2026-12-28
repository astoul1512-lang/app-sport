import { expect, test, type Page } from "@playwright/test";
import { FakeServer } from "./fake-server";
import { cbz, scanPdf } from "./files";

const seen = (page: Page, n: number) => page.getByRole("img", { name: `Page ${n}`, exact: true });

async function importFiles(page: Page, files: { name: string; buffer: Buffer }[]) {
  await page.getByRole("button", { name: "Ajouter" }).first().click();
  await page
    .getByTestId("fichiers")
    .setInputFiles(files.map((f) => ({ ...f, mimeType: "application/octet-stream" })));
  await page.getByRole("button", { name: /^Importer/ }).click();
  await expect(page.getByText("Ajouté à la bibliothèque")).toHaveCount(files.length, {
    timeout: 60_000,
  });
  await page.getByRole("button", { name: "Voir la bibliothèque" }).click();
}

async function tap(page: Page, x: number, y = 0.5) {
  const { width, height } = page.viewportSize()!;
  await page.mouse.click(width * x, height * y);
}

test("importer deux PDF, lire de droite à gauche, enchaîner et reprendre", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ta bibliothèque est vide" })).toBeVisible();
  // L'activité s'affiche même sans aucune lecture.
  await page.goto("/#/activite");
  await expect(page.getByText("Aucune page lue sur la période")).toBeVisible();
  await page.goto("/#/");
  await importFiles(page, [
    { name: "Encre Noire - Tome 2.pdf", buffer: scanPdf(3) },
    { name: "encre_noire_T01_[Team].pdf", buffer: scanPdf(6) },
  ]);

  // Sans compte, l'app prévient que rien n'est partagé.
  await expect(page.getByText(/2 tomes ne sont que sur cet appareil/)).toBeVisible();

  // Les deux noms désignent la même série, tomes dans l'ordre.
  await page
    .getByRole("link", { name: /encre noire/i })
    .first()
    .click();
  await expect(page.locator(".volumes strong")).toHaveText(["Tome 1", "Tome 2"]);
  await page.getByRole("link", { name: "Lire tome 1" }).click();
  await expect(seen(page, 1)).toBeInViewport();

  await tap(page, 0.1);
  await expect(seen(page, 2)).toBeInViewport();
  await tap(page, 0.1);
  await expect(seen(page, 3)).toBeInViewport();
  await tap(page, 0.9);
  await expect(seen(page, 2)).toBeInViewport();

  // Glisser vers la droite avance dans un manga.
  await page.mouse.move(100, 300);
  await page.mouse.down();
  await page.mouse.move(300, 305, { steps: 6 });
  await page.mouse.up();
  await expect(seen(page, 3)).toBeInViewport();

  await page.waitForTimeout(300); // fin du glissement
  await page.keyboard.press("b");
  await expect(page.getByText("Page 3 marquée")).toBeVisible();

  // La page est retrouvée après rechargement.
  await page.waitForTimeout(600);
  await page.reload();
  await expect(seen(page, 3)).toBeInViewport();

  await page.keyboard.press("End");
  await expect(seen(page, 6)).toBeInViewport();
  await page.keyboard.press("ArrowLeft");
  // Le tome suivant s'enchaîne ; au bout de la série, l'écran de fin.
  await expect(page.getByText("Tome 2", { exact: true }).last()).toBeVisible();
  await expect(seen(page, 1)).toBeInViewport();
  await page.keyboard.press("End");
  await expect(seen(page, 3)).toBeInViewport();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("heading", { name: "Tome 2 terminé" })).toBeVisible();

  await page.goto("/#/activite");
  await expect(page.getByRole("link", { name: /page 3/ })).toBeVisible();
  await expect(page.getByText("Tomes terminés").locator("..")).toContainText("2");
});

test("doubles pages en paysage, zoom, vignettes et réglages", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto("/");
  await importFiles(page, [{ name: "Double 01.cbz", buffer: cbz(5) }]);
  await page.getByRole("link", { name: "Double" }).first().click();
  await page.getByRole("link", { name: "Lire tome 1" }).click();
  await expect(seen(page, 1)).toBeInViewport();
  await page.keyboard.press("ArrowLeft");
  // Lecture de droite à gauche : la page 2 est à droite de la page 3.
  await expect(seen(page, 3)).toBeInViewport();
  await page.waitForTimeout(300);
  const [two, three] = [await seen(page, 2).boundingBox(), await seen(page, 3).boundingBox()];
  expect(two!.x).toBeGreaterThan(three!.x);

  await page.mouse.dblclick(600, 400);
  await page.waitForTimeout(300);
  expect((await seen(page, 2).boundingBox())!.width).toBeGreaterThan(two!.width * 2);
  await page.keyboard.press("0");

  await page.keyboard.press("m");
  await page.getByRole("button", { name: "Page 5", exact: true }).click();
  await expect(seen(page, 5)).toBeInViewport();

  await page.keyboard.press("r");
  await page.getByRole("radio", { name: "Gauche à droite" }).check();
  await page.getByRole("button", { name: "Fermer" }).click();
  await page.keyboard.press("ArrowLeft");
  await expect(seen(page, 2)).toBeInViewport();
});

test("une bande verticale est reconnue et se lit en défilant", async ({ page }) => {
  await page.goto("/");
  await importFiles(page, [{ name: "Bande ch 1.cbz", buffer: cbz(4, 400, 1600) }]);
  await page.getByRole("link", { name: "Bande" }).first().click();
  await page.getByRole("link", { name: "Lire chapitre 1" }).click();
  const strip = page.getByTestId("bande");
  await expect(seen(page, 1)).toBeInViewport();
  await strip.evaluate((el) => el.scrollTo(0, el.scrollHeight * 0.6));
  await expect(seen(page, 3)).toBeInViewport();
  await page.waitForTimeout(600);
  await page.reload();
  await expect(seen(page, 3)).toBeInViewport();
});

test("téléphone à l'horizontale : on défile vers le bas, d'un tome à l'autre", async ({ page }) => {
  await page.goto("/");
  await importFiles(page, [
    { name: "Fil T1.pdf", buffer: scanPdf(3) },
    { name: "Fil T2.pdf", buffer: scanPdf(4) },
  ]);
  await page.getByRole("link", { name: "Fil" }).first().click();
  await page.getByRole("link", { name: "Lire tome 1" }).click();
  await expect(seen(page, 1)).toBeInViewport();

  await page.setViewportSize({ width: 844, height: 390 });
  const strip = page.getByTestId("bande");
  await expect(seen(page, 1)).toBeInViewport();
  expect((await seen(page, 1).boundingBox())!.width).toBeGreaterThan(820);
  await strip.evaluate((el) => el.scrollBy(0, 1300));
  await expect(seen(page, 2)).toBeInViewport();

  // Tourner le téléphone garde la page.
  await page.setViewportSize({ width: 390, height: 664 });
  await expect(page.getByTestId("scene")).toBeVisible();
  await expect(seen(page, 2)).toBeInViewport();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(seen(page, 2)).toBeInViewport();

  await strip.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(page).toHaveURL(/lire/);
  await expect(page.getByRole("status")).toHaveText("Tome 2");
  await expect(seen(page, 1)).toBeInViewport();
  expect(await strip.evaluate((el) => el.scrollTop)).toBe(0);
});

test("un tome importé sur un appareil se lit sur un autre, à la bonne page", async ({
  browser,
}) => {
  const server = new FakeServer();
  const device = async () => {
    const context = await browser.newContext();
    await server.attach(context);
    const page = await context.newPage();
    await page.goto("/#/reglages");
    await page.getByLabel("Email").fill("test@exemple.fr");
    await page.getByLabel("Mot de passe", { exact: true }).fill("bon-mot-de-passe");
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page.getByText(/À jour à/)).toBeVisible();
    return page;
  };

  const mac = await device();
  await importFiles(mac, [{ name: "Partage - Tome 1.pdf", buffer: scanPdf(4) }]);
  // 4 pages, les vignettes et la couverture.
  await expect.poll(() => server.files.size, { timeout: 20_000 }).toBe(6);
  await expect
    .poll(() => [...(server.tables.get("manga_volumes")?.values() ?? [])][0]?.in_cloud, {
      timeout: 10_000,
    })
    .toBe(true);

  await expect(mac.getByText(/que sur cet appareil/)).toHaveCount(0);

  const phone = await device();
  await phone.goto("/#/");
  await phone
    .getByRole("link", { name: /Partage/ })
    .first()
    .click();
  await expect(phone.getByText("En ligne", { exact: true })).toBeVisible();
  await phone.getByRole("link", { name: "Lire tome 1" }).click();
  await expect(seen(phone, 1)).toBeInViewport();
  await tap(phone, 0.1);
  await tap(phone, 0.1);
  await expect(seen(phone, 3)).toBeInViewport();
  await expect
    .poll(() => [...(server.tables.get("manga_progress")?.values() ?? [])][0]?.page, {
      timeout: 10_000,
    })
    .toBe(2);

  await mac.goto("/#/");
  await mac
    .getByRole("link", { name: /Partage/ })
    .first()
    .click();
  await mac
    .getByRole("link", { name: /tome 1/ })
    .first()
    .click();
  await expect(seen(mac, 3)).toBeInViewport();

  // Supprimer efface aussi les fichiers en ligne, et l'autre appareil suit.
  await mac.goBack();
  await mac.getByLabel("Actions pour Tome 1").click();
  await mac.getByRole("button", { name: "Supprimer", exact: true }).first().click();
  await mac.getByRole("dialog").getByRole("button", { name: "Supprimer", exact: true }).click();
  await expect.poll(() => server.files.size).toBe(0);
});

test("la connexion survit à une fermeture brutale et à une ouverture hors réseau", async ({
  page,
  context,
}) => {
  test.setTimeout(90_000);
  await new FakeServer().attach(context);
  await page.goto("/#/reglages");
  await page.getByLabel("Email").fill("test@exemple.fr");
  await page.getByLabel("Mot de passe", { exact: true }).fill("bon-mot-de-passe");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByText(/À jour à/)).toBeVisible();

  // Ce que fait l'iPhone : localStorage perdu à la fermeture.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByText("test@exemple.fr")).toBeVisible();
  await expect(page.getByText(/À jour à/)).toBeVisible();

  // Jeton expiré et serveur injoignable : toujours connecté, jamais le formulaire.
  await page.evaluate(async () => {
    const open = indexedDB.open("tanko");
    await new Promise((r) => (open.onsuccess = r));
    const store = open.result.transaction("meta", "readwrite").objectStore("meta");
    const key = "session:sb-faux-auth-token";
    const got = store.get(key);
    await new Promise((r) => (got.onsuccess = r));
    const session = JSON.parse(got.result as string) as { expires_at: number };
    session.expires_at = 1000;
    const put = store.put(JSON.stringify(session), key);
    await new Promise((r) => (put.onsuccess = r));
    localStorage.clear();
  });
  await context.route("https://faux.supabase.co/auth/**", (route) => route.abort());
  await page.reload();
  await expect(page.getByText(/Tu es connecté/)).toBeVisible();
  await expect(page.getByLabel("Mot de passe", { exact: true })).toHaveCount(0);

  // Le réseau revient : tout repart sans rien ressaisir.
  await context.unroute("https://faux.supabase.co/auth/**");
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByText(/À jour à/)).toBeVisible({ timeout: 60_000 });
});

test("un ancien tome aux pages collées est remis en page, en ligne aussi", async ({
  page,
  context,
}) => {
  const server = new FakeServer();
  await server.attach(context);
  await page.goto("/#/reglages");
  await page.getByLabel("Email").fill("test@exemple.fr");
  await page.getByLabel("Mot de passe", { exact: true }).fill("bon-mot-de-passe");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByText(/À jour à/)).toBeVisible();
  await importFiles(page, [{ name: "Colle ch 1.pdf", buffer: scanPdf(3) }]);
  await expect.poll(() => server.files.size, { timeout: 20_000 }).toBe(5);
  await page.waitForTimeout(500);

  // Recrée un import d'avant le découpage : la page 2 devient trois pages collées.
  const old = await page.evaluate(async () => {
    const done = <T>(r: IDBRequest<T>) =>
      new Promise<T>((ok) => (r.onsuccess = () => ok(r.result)));
    const db = await done(indexedDB.open("tanko"));
    const of = (name: string) => db.transaction(name, "readwrite").objectStore(name);
    type Vol = { id: string; pages: number[][]; updated_at: string };
    const [vol] = (await done(of("volumes").getAll())) as Vol[];
    const { d, t } = (await done(of("pages").get([vol!.id, 1]))) as { d: ArrayBuffer; t: string };
    const image = await createImageBitmap(new Blob([d], { type: t }));
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height * 3;
    const ctx = canvas.getContext("2d")!;
    for (let i = 0; i < 3; i++) ctx.drawImage(image, 0, i * image.height);
    const blob = await new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b!), "image/jpeg"));
    const glued = { d: await blob.arrayBuffer(), t: blob.type };
    await done(of("pages").put(glued, [vol!.id, 1]));
    vol!.pages[1] = [canvas.width, canvas.height, 0, 0, 0, 0];
    vol!.updated_at = new Date().toISOString();
    await done(of("volumes").put(vol));
    return vol!.id;
  });
  await page.reload();

  // Le nouveau tome est en ligne (5 pages, vignettes, couverture), l'ancien a disparu.
  await expect
    .poll(() => [...server.files.keys()].filter((k) => k.includes(old)).length, { timeout: 30_000 })
    .toBe(0);
  expect(server.files.size).toBe(7);
  await page.goto("/#/");
  await page.getByRole("link", { name: "Colle" }).first().click();
  await expect(page.locator(".volumes li")).toHaveCount(1);
  await expect(page.locator(".volumes")).toContainText("5 pages");
});

test("messages d'erreur : fichier inconnu et mauvais mot de passe", async ({ page, context }) => {
  await new FakeServer().attach(context);
  await page.goto("/");
  await page.getByRole("button", { name: "Ajouter" }).first().click();
  await page
    .getByTestId("fichiers")
    .setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("rien") });
  await page.getByRole("button", { name: /^Importer/ }).click();
  await expect(page.getByText("Ce fichier n'est ni un PDF ni un CBZ.")).toBeVisible();
  await page.goto("/#/reglages");
  await page.reload();
  await page.getByLabel("Email").fill("test@exemple.fr");
  await page.getByLabel("Mot de passe", { exact: true }).fill("faux");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByText("Email ou mot de passe incorrect.")).toBeVisible();
});
