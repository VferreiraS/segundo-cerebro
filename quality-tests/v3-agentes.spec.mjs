import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("v3-limpo")) {
      localStorage.clear();
      sessionStorage.setItem("v3-limpo", "1");
    }
  });
  await page.goto("/");
  await expect(page.locator("main h1")).toBeVisible();
});

test("dashboard mostra 6 agentes, LIVE FLOW, métricas e gráfico", async ({ page }) => {
  await expect(page.getByRole("heading", { name: /6 agentes online/ })).toBeVisible();
  await expect(page.locator('[data-testid="agente"]')).toHaveCount(6);
  for (const nome of ["CAPTURADOR", "CLASSIFICADOR", "CONECTOR", "REVISOR", "REGISTRADOR", "RESUMIDOR"]) {
    await expect(page.locator(".agentes-grade")).toContainText(nome);
  }
  await expect(page.locator('[data-testid="live-flow"]')).toBeVisible();
  await expect(page.locator('[data-testid="live-etapa"]')).toHaveCount(5);
  await expect(page.locator("#metricas")).toContainText("Memórias");
  await expect(page.locator("#metricas")).toContainText("Força média");
  await expect(page.locator(".grafico-evolucao")).toBeVisible();
  await expect(page.locator("#relogio-sessao")).toHaveText(/\d{2}:\d{2}:\d{2}/);
});

test("captura inteligente classifica, conecta, registra motivo e dedupe reforça", async ({ page }) => {
  await page.locator("#cap-rapida").fill("Prefiro café sem açúcar de manhã");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.locator("#cap-rapida-aviso")).toHaveText("Na inbox ✓");
  await expect(page.locator('[data-testid="classif-selo"]')).toContainText("Classificado como preferencia");
  await expect(page.locator('[data-testid="live-etapa"][data-status="concluido"]')).toHaveCount(5);
  await expect(page.locator('[data-testid="log-lista"]')).toContainText("Motivo:");
  await expect(page.locator('[data-testid="log-item"]')).not.toHaveCount(0);

  // Mesma ideia de novo: não duplica, reforça e explica.
  await page.locator("#cap-rapida").fill("Prefiro cafe sem acucar de manha");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.locator('[data-testid="classif-selo"]')).toContainText("Parece repetida");
  await expect(page.locator('[data-testid="log-lista"]')).toContainText("deduplicou");

  // Persiste após recarregar.
  await page.reload();
  await expect(page.locator('[data-testid="log-lista"]')).toContainText("Motivo:");
});

test("pendência com data e projeto são classificados", async ({ page }) => {
  await page.locator("#cap-rapida").fill("Preciso revisar o estoque do StoK amanhã");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.locator('[data-testid="classif-selo"]')).toContainText("Classificado como pendencia");
  await expect(page.locator('[data-testid="classif-selo"]')).toContainText("prazo");
  await page.goto("/#/pendencias");
  await expect(page.locator("main")).toContainText("Preciso revisar o estoque do StoK amanhã");
});

test("perguntar ao cérebro responde com fonte clicável e não inventa", async ({ page }) => {
  await page.locator("#cap-rapida").fill("Prefiro café sem açúcar de manhã");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.locator("#cap-rapida-aviso")).toHaveText("Na inbox ✓");

  await page.locator("#pergunta-cerebro").fill("como eu gosto do café?");
  await page.getByRole("button", { name: "Perguntar ao cérebro" }).click();
  await expect(page.locator('[data-testid="fonte-citada"]').first()).toBeVisible();
  await expect(page.locator("#pergunta-resposta")).toContainText("Fonte:");

  await page.locator("#pergunta-cerebro").fill("zzzqqq inexistente");
  await page.getByRole("button", { name: "Perguntar ao cérebro" }).click();
  await expect(page.locator("#pergunta-resposta")).toContainText("Não lembro disso ainda");
});

test("revisão espaçada: lembrei registra e agenda próxima", async ({ page }) => {
  const item = page.locator('[data-testid="revisao-item"]');
  await expect(item).toBeVisible();
  await item.getByRole("button", { name: "Lembrei" }).click();
  await expect(page.locator('[data-testid="log-lista"]')).toContainText("revisão: lembrou");
  await expect(page.locator('[data-testid="log-lista"]')).toContainText("próxima revisão");
});

test("mobile sem overflow horizontal no dashboard", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole("heading", { name: /6 agentes online/ })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("export JSON leva registro e import restaura", async ({ page }) => {
  await page.locator("#cap-rapida").fill("Decidi usar o painel todo dia de manhã");
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.locator("#cap-rapida-aviso")).toHaveText("Na inbox ✓");
  await page.goto("/#/config");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exportar backup (JSON)" }).click()
  ]);
  const caminho = await download.path();
  const fs = await import("node:fs");
  const backup = JSON.parse(fs.readFileSync(caminho, "utf8"));
  expect(backup.schema).toBe(2);
  expect(Array.isArray(backup.registro)).toBe(true);
  expect(backup.registro.length).toBeGreaterThan(0);
  expect(backup.registro[0].motivo).toBeTruthy();
});

test("vitrine mostra projetos reais e ponte para o espaço do app, sem memória privada", async ({ page }) => {
  await expect(page.locator('[data-testid="vitrine"]')).toBeVisible();
  await expect(page.locator('[data-testid="vitrine-projeto"]')).toHaveCount(6);
  await expect(page.locator('[data-testid="vitrine"]')).toContainText("Segundo Cérebro — Vitrine");
  await expect(page.locator('[data-testid="vitrine"]')).toContainText("equipe de montagem");
  await expect(page.locator('[data-testid="vitrine"]')).toContainText("Aqui não entra memória privada");
  await expect(page.locator('[data-testid="vitrine-projeto"][href*="galeria-lenara"]')).toHaveCount(1);
});
