// Segurança: todo texto de nota, captura, busca e importação é tratado como hostil.
import { test, expect } from "@playwright/test";

const PAYLOADS = [
  '<img src=x onerror="window.__xss=1">',
  "<script>window.__xss=2</script>",
  "[clique](javascript:window.__xss=3)",
  '<svg onload="window.__xss=4"></svg>',
  "‮texto invertido",
  "[[<img src=x onerror=window.__xss=5>]]"
];

test.beforeEach(async ({ page }) => {
  page.on("dialog", (d) => d.accept());
});

test("payloads em título e corpo viram texto inerte", async ({ page }) => {
  await page.goto("/#/nota/novo");
  await page.getByLabel("Título").fill(PAYLOADS[0]);
  await page.getByLabel("Texto").fill(PAYLOADS.join("\n\n"));
  await page.getByRole("button", { name: "Guardar" }).click();

  await expect(page.locator("main")).toContainText("<script>window.__xss=2</script>");
  await expect(page.locator("article img, article script, article svg")).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

test("payloads na busca não executam", async ({ page }) => {
  await page.goto("/#/nota/novo");
  await page.getByLabel("Título").fill("Alvo de busca");
  await page.getByLabel("Texto").fill(PAYLOADS[1]);
  await page.getByRole("button", { name: "Guardar" }).click();

  await page.goto(`/#/busca?q=${encodeURIComponent("script")}`);
  await expect(page.locator("#busca-resultados")).toContainText("Alvo de busca");
  await expect(page.locator("#busca-resultados script")).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

test("importação com payloads não executa e vira texto", async ({ page }) => {
  await page.goto("/#/config");
  const backup = {
    schema: 1,
    notas: [
      { id: "xss-1", tipo: "nota", titulo: PAYLOADS[2], corpo: PAYLOADS[3] },
      { id: "xss-2", tipo: "captura", titulo: PAYLOADS[5], corpo: PAYLOADS[1] }
    ]
  };
  await page.setInputFiles("#imp-arquivo", {
    name: "importar.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup))
  });
  await expect(page.locator("#imp-previa")).toContainText("2 nota(s)");
  await page.getByRole("button", { name: "Importar" }).click();
  await page.goto("/#/nota/xss-1");
  await expect(page.locator("main")).toContainText("clique");
  await expect(page.locator("main svg, main script, main img")).toHaveCount(0);
  await expect(page.locator("main a[href^='javascript']")).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

test("link com esquema perigoso não vira link clicável", async ({ page }) => {
  await page.goto("/#/nota/novo");
  await page.getByLabel("Título").fill("Link perigoso");
  await page.getByLabel("Texto").fill(PAYLOADS[2]);
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.locator("article a[href^='javascript']")).toHaveCount(0);
  await expect(page.locator("article")).toContainText("clique");
});
