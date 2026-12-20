// Import/export: JSON exportado e reimportado em instalação limpa mantém as mesmas contagens.
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

test.beforeEach(async ({ page }) => {
  page.on("dialog", (d) => d.accept());
});

// O download do Playwright fica num caminho temporário sem extensão; o app exige .json/.md pelo nome.
const comNome = (caminho, nome) => ({
  name: nome,
  mimeType: nome.endsWith(".md") ? "text/markdown" : "application/json",
  buffer: readFileSync(caminho)
});

test("exporta JSON, apaga tudo e importa de volta com as mesmas contagens", async ({ page }) => {
  await page.goto("/#/config");
  const resumoAntes = await page.locator('section[aria-labelledby="cfg-dados"] p').first().textContent();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exportar backup (JSON)" }).click()
  ]);
  const caminho = await download.path();
  const conteudo = readFileSync(caminho, "utf8");
  const backup = JSON.parse(conteudo);
  expect(backup.schema).toBe(2);
  expect(backup.notas.length).toBeGreaterThan(0);
  expect(backup.memorias.length).toBeGreaterThan(0);

  await page.getByLabel("Confirmação").fill("APAGAR TUDO");
  await page.getByRole("button", { name: "Apagar tudo deste aparelho" }).click();
  await page.goto("/#/config");
  await expect(page.locator('section[aria-labelledby="cfg-dados"] p').first()).toHaveText("0 nota(s), 0 memória(s) e 4 projeto(s) neste aparelho.");

  await page.setInputFiles("#imp-arquivo", comNome(caminho, "backup.json"));
  await expect(page.locator("#imp-previa")).toContainText(`${backup.notas.length} nota(s)`);
  await page.getByRole("button", { name: "Importar" }).click();

  await page.goto("/#/config");
  await expect(page.locator('section[aria-labelledby="cfg-dados"] p').first()).toHaveText(resumoAntes.trim());
});

test("importar o mesmo arquivo de novo não duplica notas (mesclar por id)", async ({ page }) => {
  await page.goto("/#/config");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exportar backup (JSON)" }).click()
  ]);
  const caminho = await download.path();
  const antes = await page.locator('section[aria-labelledby="cfg-dados"] p').first().textContent();
  await page.setInputFiles("#imp-arquivo", comNome(caminho, "backup.json"));
  await page.getByRole("button", { name: "Importar" }).click();
  await page.goto("/#/config");
  await expect(page.locator('section[aria-labelledby="cfg-dados"] p').first()).toHaveText(antes.trim());
});

test("Markdown exportado é reimportado com as notas", async ({ page }) => {
  await page.goto("/#/config");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exportar Markdown" }).click()
  ]);
  const caminho = await download.path();
  const texto = readFileSync(caminho, "utf8");
  expect(texto).toContain("<!-- fim-nota -->");
  const antes = await page.locator('section[aria-labelledby="cfg-dados"] p').first().textContent();
  await page.setInputFiles("#imp-arquivo", comNome(caminho, "backup.md"));
  await expect(page.locator("#imp-previa")).toContainText("Markdown");
  await page.getByRole("button", { name: "Importar" }).click();
  await page.goto("/#/config");
  await expect(page.locator('section[aria-labelledby="cfg-dados"] p').first()).toHaveText(antes.trim());
});
