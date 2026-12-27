// Abertura v4.1: entrada única full-bleed, sem login inventado,
// etiqueta "Último uso" local e rodapé privacidade/termos.
import { test, expect } from "@playwright/test";

test("abertura: entrada única, sem abas nem botão falso de login", async ({ page }) => {
  await page.goto("/");
  const abertura = page.getByTestId("abertura");
  await expect(abertura).toBeVisible();
  await expect(abertura.locator("canvas.abertura-arte")).toBeVisible();
  await expect(page.getByTestId("abertura-entrar")).toBeVisible();
  await expect(page.getByRole("button", { name: "Capturar uma ideia" })).toBeVisible();
  // Sem abas Entrar/Cadastrar e sem Google/Apple inventados: não há login aqui.
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(abertura).not.toContainText(/Google|Apple|Cadastrar|e-mail/i);
  // Rodapé privacidade/termos abre texto de verdade.
  await abertura.getByRole("button", { name: "Privacidade" }).click();
  await expect(page.getByRole("dialog")).toContainText("não tem conta");
  await page.getByRole("dialog").getByRole("button", { name: "Entendi" }).click();
  await abertura.getByRole("button", { name: "Termos" }).click();
  await expect(page.getByRole("dialog")).toContainText("gratuito e oferecido como está");
  await page.getByRole("dialog").getByRole("button", { name: "Entendi" }).click();
  // Entrada principal rola até o painel (atividades ao vivo continua lá).
  await page.getByTestId("abertura-entrar").click();
  await expect(page.locator("#atividades-ao-vivo")).toBeInViewport();
});

test("último uso: etiqueta local continua na última seção", async ({ page }) => {
  await page.goto("/#/memoria");
  await expect(page.locator("main h1").first()).toBeVisible();
  await page.goto("/#/inicio");
  await expect(page.getByTestId("ultimo-uso")).toContainText("Último uso: Memória");
  await expect(page.getByTestId("abertura-entrar")).toContainText("Continuar em Memória");
  await page.getByTestId("abertura-entrar").click();
  await expect(page).toHaveURL(/#\/memoria/);
  // Guardado só neste aparelho.
  const guardado = await page.evaluate(() => localStorage.getItem("sb:ultimo-uso:v1"));
  expect(JSON.parse(guardado).rota).toBe("memoria");
});
