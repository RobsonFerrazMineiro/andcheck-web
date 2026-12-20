import { expect, test, type Page } from "@playwright/test";
import { requiredEnv } from "./credentials";

const email = process.env.E2E_EMAIL ?? "admin@andcheck.com.br";
const password = requiredEnv("E2E_PASSWORD");

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

async function clearOfflineDb(page: Page) {
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase("andcheck-offline");
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      request.onblocked = () => resolve();
    });
  });
}

function readQueuedActions(page: Page) {
  return page.evaluate(async () => {
    const request = indexedDB.open("andcheck-offline");
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    const transaction = db.transaction("syncQueue", "readonly");
    const store = transaction.objectStore("syncQueue");
    const items = await new Promise<Array<{ action: string }>>(
      (resolve, reject) => {
        const getAll = store.getAll();
        getAll.onsuccess = () => resolve(getAll.result);
        getAll.onerror = () => reject(getAll.error);
      },
    );

    db.close();
    return items.map((item) => item.action);
  });
}

test("queues a scaffold creation while offline", async ({ page }) => {
  await login(page);
  await page.goto("/andaimes/novo");

  await clearOfflineDb(page);
  await page.reload();

  await expect(page.getByPlaceholder(/Plataforma B/)).toBeVisible();
  await expect(page.getByPlaceholder("12.5")).toBeVisible();

  await page
    .getByPlaceholder(/Plataforma B/)
    .fill("Offline E2E - Plataforma");
  await page.getByPlaceholder(/Manuten/).fill("Area E2E");
  await page.getByPlaceholder("12.5").fill("4");
  await page.getByPlaceholder(/respons/i).fill("Equipe E2E");

  await page.route("**/api/connectivity**", (route) =>
    route.fulfill({ status: 503, body: "offline" }),
  );

  await page.getByRole("button", { name: /Cadastrar Andaime/i }).click();

  await expect(page).toHaveURL(/\/sincronizacao/);

  await expect.poll(() => readQueuedActions(page)).toContain("scaffold.create");
});

test("queues a scaffold update while offline", async ({ page }) => {
  await login(page);
  await page.goto("/andaimes/novo");

  await clearOfflineDb(page);
  await page.reload();

  const suffix = Date.now();
  await page.getByPlaceholder(/Plataforma B/).fill(`E2E Edit ${suffix}`);
  await page.getByPlaceholder(/Manuten/).fill("Area E2E");
  await page.getByPlaceholder("12.5").fill("4");
  await page.getByPlaceholder(/respons/).fill("Equipe E2E");

  await page.getByRole("button", { name: /Cadastrar Andaime/i }).click();
  await expect(page).toHaveURL(/\/andaimes\/(?!novo$)[^/]+$/);

  const detailUrl = page.url();
  await page.goto(`${detailUrl}/editar`);
  await expect(page).toHaveURL(/\/andaimes\/[^/]+\/editar/);
  await expect(page.getByRole("button", { name: /Salvar Alteracoes/i })).toBeVisible();

  await page.getByPlaceholder(/Plataforma B/).fill(`E2E Editado ${suffix}`);
  await page.route("**/api/connectivity**", (route) =>
    route.fulfill({ status: 503, body: "offline" }),
  );

  await page.getByRole("button", { name: /Salvar Alteracoes/i }).click();

  await expect(page).toHaveURL(/\/sincronizacao/);
  await expect.poll(() => readQueuedActions(page)).toContain("scaffold.update");
});
