// Offline: depois da primeira abertura, o painel abre sem rede e guarda capturas no aparelho.
import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  page.on("dialog", (d) => d.accept());
});

test("abre sem rede e guarda captura no aparelho", async ({ page, context }) => {
  await page.goto("/");
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 }).catch(() => {});
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 });

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("main h1").first()).toBeVisible();

  await page.locator("#cap-rapida").fill("Captura feita offline");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.locator("#cap-rapida-aviso")).toHaveText("Na inbox ✓");

  await page.reload();
  await page.goto("/#/captura");
  await expect(page.locator("main")).toContainText("Captura feita offline");
  await context.setOffline(false);
});

test("a reabertura mantém os dados", async ({ page }) => {
  await page.goto("/#/pendencias");
  await page.getByText("Nova pendência").click();
  await page.locator("#p-titulo").fill("Pendência que deve sobreviver");
  await page.getByRole("button", { name: "Adicionar" }).click();
  await page.reload();
  await page.goto("/#/pendencias");
  await expect(page.locator(".linha-pend", { hasText: "Pendência que deve sobreviver" })).toBeVisible();
});
