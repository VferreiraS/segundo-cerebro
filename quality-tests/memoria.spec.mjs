// Memória de IA (v2): criar, perguntar com fontes, esquecer com Desfazer, apagar de vez,
// exportar sem a camada pessoal, importar, migrar do schema 1 e XSS. Só dados fictícios, sem rede externa.
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

test.beforeEach(async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  // Estado limpo: a primeira carga semeia só os exemplos fictícios.
  await page.goto("/#/inicio");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

/** Abre "Lembrar disso", preenche e guarda. Usa o diálogo real da tela. */
async function lembrar(page, texto) {
  await page.goto("/#/memoria");
  await page.getByRole("button", { name: "Lembrar disso", exact: true }).click();
  const dlg = page.locator("#dlg-geral");
  await dlg.locator("#mem-texto").fill(texto);
  await dlg.getByRole("button", { name: "Guardar memória" }).click();
}

const cartaoCom = (page, texto) => page.locator("article.cartao.memoria", { hasText: texto });

test("cria memória pela UI, mostra o tipo e persiste após recarregar", async ({ page }) => {
  const texto = "Memória fictícia de criação para o teste";
  await lembrar(page, texto);
  await expect(cartaoCom(page, texto)).toHaveCount(1);
  await expect(cartaoCom(page, texto).locator(".selo").first()).toHaveText("FATO");

  await page.reload();
  await expect(cartaoCom(page, texto)).toHaveCount(1);
});

test("guardar a mesma memória duas vezes não cria uma segunda entrada", async ({ page }) => {
  const texto = "Memória fictícia repetida para o teste";
  await lembrar(page, texto);
  await lembrar(page, texto);
  await expect(cartaoCom(page, texto)).toHaveCount(1);
});

test("editar memória troca o texto na lista", async ({ page }) => {
  await lembrar(page, "Memória fictícia antes da edição");
  await cartaoCom(page, "antes da edição").getByRole("button", { name: "Editar", exact: true }).click();
  await page.locator("#dlg-geral").locator("#mem-texto").fill("Memória fictícia depois da edição");
  await page.locator("#dlg-geral").getByRole("button", { name: "Guardar alterações" }).click();
  await expect(cartaoCom(page, "depois da edição")).toHaveCount(1);
  await expect(cartaoCom(page, "antes da edição")).toHaveCount(0);
});

test("perguntar acha memória sem acento e cita a fonte", async ({ page }) => {
  await lembrar(page, "Prefere café sem açúcar de manhã (teste fictício)");
  await page.goto("/#/memoria");
  await page.getByLabel("O que você quer lembrar?").fill("cafe sem acucar");
  await page.getByRole("button", { name: "Perguntar", exact: true }).click();
  const resposta = page.locator("#mem-resposta");
  await expect(resposta).toContainText("Pelo que eu lembro");
  await expect(resposta).toContainText("café");
  await expect(resposta.locator("mark").first()).toBeVisible();
});

test("pergunta sem relação responde 'não lembro' e oferece capturar", async ({ page }) => {
  await page.goto("/#/memoria");
  await page.getByLabel("O que você quer lembrar?").fill("zzzqqq");
  await page.getByRole("button", { name: "Perguntar", exact: true }).click();
  const resposta = page.locator("#mem-resposta");
  await expect(resposta).toContainText("Não lembro disso ainda.");
  await expect(resposta.getByRole("button", { name: "Capturar a pergunta" })).toBeVisible();
});

test("esquecer tira a memória da lista e da busca, e Desfazer restaura", async ({ page }) => {
  const texto = "Memória fictícia de desfazer no teste";
  await lembrar(page, texto);
  await cartaoCom(page, texto).getByRole("button", { name: "Esquecer", exact: true }).click();
  await expect(cartaoCom(page, texto)).toHaveCount(0);
  await expect(page.locator(".toast")).toContainText("Esquecida");

  await page.locator(".toast").getByRole("button", { name: "Desfazer" }).click();
  await expect(cartaoCom(page, texto)).toHaveCount(1);
});

test("memória esquecida continua fora após recarregar, fica na aba Esquecidas e sai da busca", async ({ page }) => {
  const texto = "Memória fictícia esquecida para persistir";
  await lembrar(page, texto);
  await cartaoCom(page, texto).getByRole("button", { name: "Esquecer", exact: true }).click();
  await expect(page.locator(".toast")).toContainText("Esquecida");

  await page.goto("/#/busca?q=persistir");
  await expect(page.locator("#busca-resultados")).not.toContainText(texto);

  await page.goto("/#/memoria");
  await expect(cartaoCom(page, texto)).toHaveCount(0);
  await page.getByRole("group", { name: "Filtrar por situação" }).getByRole("button", { name: "Esquecidas" }).click();
  await expect(cartaoCom(page, texto)).toHaveCount(1);
  await cartaoCom(page, texto).getByRole("button", { name: "Restaurar", exact: true }).click();
  await page.getByRole("group", { name: "Filtrar por situação" }).getByRole("button", { name: "Todas" }).click();
  await expect(cartaoCom(page, texto)).toHaveCount(1);
});

test("apagar de vez pede confirmação; Cancelar mantém a memória", async ({ page }) => {
  const texto = "Memória fictícia para cancelar o apagar";
  await lembrar(page, texto);
  await cartaoCom(page, texto).getByRole("button", { name: "Apagar de vez", exact: true }).click();
  const dlg = page.locator("#dlg-geral");
  await expect(dlg.getByRole("heading", { name: "Apagar esta memória para sempre?" })).toBeVisible();
  await expect(dlg.getByRole("button", { name: "Cancelar" })).toBeFocused();
  await dlg.getByRole("button", { name: "Cancelar" }).click();
  await expect(cartaoCom(page, texto)).toHaveCount(1);
});

test("apagar de vez remove a memória para sempre", async ({ page }) => {
  const texto = "Memória fictícia para apagar de vez";
  await lembrar(page, texto);
  await cartaoCom(page, texto).getByRole("button", { name: "Apagar de vez", exact: true }).click();
  await page.locator("#dlg-geral").getByRole("button", { name: "Apagar", exact: true }).click();
  await expect(cartaoCom(page, texto)).toHaveCount(0);

  await page.reload();
  await page.goto("/#/memoria");
  await page.getByRole("group", { name: "Filtrar por situação" }).getByRole("button", { name: "Esquecidas" }).click();
  await expect(cartaoCom(page, texto)).toHaveCount(0);
});

test("exportar sem a camada pessoal não leva memórias pessoais nem notas de pessoas", async ({ page }) => {
  await page.goto("/#/config");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exportar sem a camada pessoal" }).click()
  ]);
  expect(download.suggestedFilename()).toMatch(/^segundo-cerebro-sem-pessoal-\d{4}-\d{2}-\d{2}\.json$/);
  const backup = JSON.parse(readFileSync(await download.path(), "utf8"));
  expect(backup.schema).toBe(2);
  expect(backup.memorias.map((m) => m.id)).toContain("ex-mem-projeto");
  expect(backup.memorias.every((m) => m.camada !== "pessoal")).toBe(true);
  expect(backup.notas.some((n) => n.tipo === "pessoa")).toBe(false);
});

test("importa memória do JSON, mostra a prévia e mescla", async ({ page }) => {
  await page.goto("/#/config");
  const agora = new Date().toISOString();
  const backup = {
    schema: 2,
    notas: [],
    projetos: [],
    memorias: [
      {
        id: "imp-mem-teste",
        tipo: "rotina",
        afirmacao: "Memória importada fictícia para o teste",
        camada: "pessoal",
        fonte: { tipo: "importado", ref: "" },
        criadaEm: agora,
        atualizadaEm: agora
      }
    ]
  };
  await page.setInputFiles("#imp-arquivo", {
    name: "importar.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup))
  });
  await expect(page.locator("#imp-previa")).toContainText("1 memória(s)");
  await page.getByRole("button", { name: "Importar" }).click();

  await page.goto("/#/memoria");
  await expect(cartaoCom(page, "Memória importada fictícia para o teste")).toHaveCount(1);
});

test("migra dados do schema 1 sem perder notas e guarda cópia do original", async ({ page }) => {
  const antigo = { schema: 1, notas: [{ id: "mig-nota", tipo: "nota", titulo: "Nota antiga fictícia", corpo: "Texto antigo fictício" }] };
  // Antes de qualquer script do app: o pagehide da página anterior não pode gravar por cima do schema 1.
  await page.addInitScript((dados) => {
    if (sessionStorage.getItem("sb-teste-migracao")) return;
    sessionStorage.setItem("sb-teste-migracao", "1");
    localStorage.clear();
    localStorage.setItem("sb:dados:v1", JSON.stringify(dados));
    localStorage.setItem("sb:prefs:v1", JSON.stringify({ semente: true }));
  }, antigo);
  // Query diferente força recarga completa (goto só com hash não recarrega a página).
  await page.goto("/?migracao=1#/inicio");
  await expect(page.locator("main h1").first()).toBeVisible();

  const copia = await page.evaluate(() => localStorage.getItem("sb:dados:v1:pre-memoria"));
  expect(JSON.parse(copia).schema).toBe(1);

  await page.locator("#cap-rapida").fill("Captura para gravar o schema novo");
  await page.getByRole("button", { name: "Guardar" }).click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("sb:dados:v1")).schema === 2);
  const dados = await page.evaluate(() => JSON.parse(localStorage.getItem("sb:dados:v1")));
  expect(dados.notas.some((n) => n.id === "mig-nota")).toBe(true);
  expect(dados.memorias).toEqual([]);
});

test("payloads em memória viram texto inerte e não executam", async ({ page }) => {
  const payload = '<img src=x onerror="window.__xss=9">';
  await lembrar(page, `Memória de teste ${payload}`);
  await expect(cartaoCom(page, "Memória de teste")).toContainText("<img src=x");
  await expect(page.locator("main img")).toHaveCount(0);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});
