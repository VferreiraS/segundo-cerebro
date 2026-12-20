// Acessibilidade: axe sem violações críticas ou sérias nas telas principais.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const TELAS = [
  "#/inicio",
  "#/busca",
  "#/notas",
  "#/nota/novo",
  "#/grafo",
  "#/pendencias",
  "#/decisoes",
  "#/memoria",
  "#/diario",
  "#/captura",
  "#/config",
  "#/projeto/stok"
];

for (const tela of TELAS) {
  test(`axe sem violações críticas ou sérias em ${tela}`, async ({ page }) => {
    await page.goto(`/${tela}`);
    await expect(page.locator("main")).toBeVisible();
    const resultado = await new AxeBuilder({ page }).analyze();
    const graves = resultado.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
    expect(
      graves,
      JSON.stringify(graves.map((v) => ({ id: v.id, impacto: v.impact, nos: v.nodes.length })))
    ).toEqual([]);
  });
}
