// Pacote de memórias reais (schema 2, exemplo:false) com fixture FICTÍCIA: prévia, descarte de item inválido,
// mesclar, apagar exemplos (faixa some), recall achando a memória importada e reimportação sem duplicar.
// O pacote pessoal real nunca entra aqui nem no repositório.
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

test.beforeEach(async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  // Estado limpo: a primeira carga semeia só os exemplos fictícios (faixa "Dados de exemplo" visível).
  await page.goto("/#/inicio");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

const fixture = {
  name: "pacote-ficticio.json",
  mimeType: "application/json",
  buffer: readFileSync(new URL("./fixtures/pacote-ficticio.json", import.meta.url))
};
const cartaoCom = (page, texto) => page.locator("article.cartao.memoria", { hasText: texto });
const resumoDados = (page) => page.locator('section[aria-labelledby="cfg-dados"] p').first();

test("prévia do pacote conta memórias novas e descarta item sem texto", async ({ page }) => {
  await page.goto("/#/config");
  await page.setInputFiles("#imp-arquivo", fixture);
  await expect(page.locator("#imp-previa")).toContainText("3 memória(s)");
  await expect(page.locator("#imp-previa")).toContainText("1 item(ns) descartado(s)");
  await expect(page.locator("#imp-previa")).toContainText("Nada é apagado ao mesclar.");
});

test("importar pacote, apagar exemplos faz a faixa sumir e a memória importada aparece e responde", async ({ page }) => {
  await page.goto("/#/inicio");
  await expect(page.locator("#faixa-exemplo")).toBeVisible();

  await page.goto("/#/config");
  await page.setInputFiles("#imp-arquivo", fixture);
  await page.getByRole("button", { name: "Importar", exact: true }).click();

  await page.getByRole("button", { name: "Apagar exemplos", exact: true }).click();
  await expect(page.locator('section[aria-labelledby="cfg-exemplos"] p').first()).toHaveText("Nenhum exemplo neste aparelho.");

  await page.goto("/#/inicio");
  await expect(page.locator("#faixa-exemplo")).toBeHidden();

  await page.goto("/#/memoria");
  await expect(cartaoCom(page, "prefere pauta curta")).toHaveCount(1);
  await page.getByLabel("O que você quer lembrar?").fill("pauta curta");
  await page.getByRole("button", { name: "Perguntar", exact: true }).click();
  await expect(page.locator("#mem-resposta")).toContainText("Pelo que eu lembro");
  await expect(page.locator("#mem-resposta")).toContainText("pauta");
});

test("reimportar o mesmo pacote não duplica memórias", async ({ page }) => {
  await page.goto("/#/config");
  await page.setInputFiles("#imp-arquivo", fixture);
  await page.getByRole("button", { name: "Importar", exact: true }).click();
  await page.goto("/#/config");
  const depois1 = await resumoDados(page).textContent();

  await page.setInputFiles("#imp-arquivo", fixture);
  await page.getByRole("button", { name: "Importar", exact: true }).click();
  await page.goto("/#/config");
  await expect(resumoDados(page)).toHaveText(depois1.trim());

  await page.goto("/#/memoria");
  await expect(cartaoCom(page, "prefere pauta curta")).toHaveCount(1);
});
