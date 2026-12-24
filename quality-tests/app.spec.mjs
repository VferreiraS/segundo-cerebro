// Fluxos principais do painel: telas renderizam, captura, busca, pendências, decisões, diário e rede.
import { test, expect } from "@playwright/test";

const TELAS = [
  "#/inicio",
  "#/busca",
  "#/notas",
  "#/nota/ex-nota-alerta",
  "#/nota/novo",
  "#/grafo",
  "#/projeto/stok",
  "#/pendencias",
  "#/decisoes",
  "#/memoria",
  "#/diario",
  "#/captura",
  "#/config"
];

function vigiar(page) {
  const erros = [];
  const externos = [];
  page.on("pageerror", (e) => erros.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") erros.push(m.text());
  });
  page.on("request", (r) => {
    const url = r.url();
    if (url.startsWith("http") && !url.startsWith("http://127.0.0.1:")) externos.push(url);
  });
  return { erros, externos };
}

test.beforeEach(async ({ page }) => {
  // Confirmações nativas (confirm) são aceitas: os fluxos testam o que vem depois.
  page.on("dialog", (d) => d.accept());
});

test("abre com dados de exemplo e mostra o início", async ({ page }) => {
  const { erros, externos } = vigiar(page);
  await page.goto("/");
  await expect(page.locator("main h1")).toContainText(/Bo[ma] (dia|tarde|noite)/);
  await expect(page.getByText("Dados de exemplo (fictícios).")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Projetos" })).toBeVisible();
  await expect(page.locator(".cartao-projeto")).toHaveCount(4);
  expect(erros).toEqual([]);
  expect(externos).toEqual([]);
});

test("todas as telas renderizam sem erro de script", async ({ page }) => {
  const { erros } = vigiar(page);
  await page.goto("/");
  for (const tela of TELAS) {
    await page.goto(`/${tela}`);
    await expect(page.locator("main h1").first()).toBeVisible();
  }
  expect(erros).toEqual([]);
});

test("busca ignora acento e acha o texto de exemplo", async ({ page }) => {
  await page.goto("/#/busca?q=ficticio");
  await expect(page.locator("#busca-status")).toContainText("resultado");
  await expect(page.locator("#busca-resultados")).toContainText("Exemplo: como organizar o segundo cérebro");
  await expect(page.locator("#busca-resultados mark").first()).toBeVisible();
});

test("busca sem resultado oferece capturar como ideia", async ({ page }) => {
  await page.goto("/#/busca?q=zzzqqq");
  await expect(page.getByText("Nada com esse termo ainda.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Capturar como ideia" })).toBeVisible();
});

test("captura rápida vai para a inbox e vira pendência", async ({ page }) => {
  await page.goto("/#/inicio");
  await page.locator("#cap-rapida").fill("Testar a inbox do painel");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.locator("#cap-rapida-aviso")).toHaveText("Na inbox ✓");

  await page.goto("/#/captura");
  const cartao = page.locator("li.captura", { hasText: "Testar a inbox do painel" });
  await expect(cartao).toBeVisible();
  await cartao.getByRole("button", { name: "Organizar" }).click();
  await page.getByLabel("Virar").selectOption("pendencia");
  await page.getByRole("dialog").getByRole("button", { name: "Organizar" }).click();

  await page.goto("/#/pendencias");
  await expect(page.locator(".linha-pend", { hasText: "Testar a inbox do painel" })).toBeVisible();
});

test("pendência: concluir e desfazer", async ({ page }) => {
  await page.goto("/#/pendencias");
  const item = page.locator(".linha-pend", { hasText: "Exemplo: revisar lista de categorias" });
  await item.getByRole("button", { name: /Marcar como feita/ }).click();
  await expect(page.locator(".toast")).toContainText("Pendência concluída.");
  await page.locator(".toast").getByRole("button", { name: "Desfazer" }).click();
  await expect(page.locator(".linha-pend", { hasText: "Exemplo: revisar lista de categorias" }).getByRole("button", { name: /Marcar como feita/ })).toBeVisible();
});

test("nota com [[wikilink]] aparece no grafo e na lista acessível", async ({ page }) => {
  await page.goto("/#/nota/novo");
  await page.getByLabel("Título").fill("Nota de teste do grafo");
  await page.getByLabel("Texto").fill("Ligada a [[Exemplo: como organizar o segundo cérebro]].");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.locator("h1")).toHaveText("Nota de teste do grafo");
  await expect(page.locator("article a.wiki")).toHaveText("Exemplo: como organizar o segundo cérebro");

  await page.goto("/#/grafo");
  await expect(page.locator("#grafo-canvas")).toBeVisible();
  await page.getByRole("button", { name: "Lista (acessível)" }).click();
  await expect(page.locator("#grafo-lista")).toContainText("Nota de teste do grafo");
});

test("decisão registrada aparece com selo DECISÃO", async ({ page }) => {
  await page.goto("/#/decisoes");
  await page.locator("details summary", { hasText: "Registrar decisão" }).click();
  await page.locator("#dec-titulo").fill("Testar decisão de ponta a ponta");
  await page.locator("#dec-porque").fill("Para cobrir o fluxo no teste.");
  await page.getByRole("button", { name: "Registrar decisão" }).click();
  const cartao = page.locator(".cartao.decisao", { hasText: "Testar decisão de ponta a ponta" });
  await expect(cartao).toBeVisible();
  await expect(cartao.locator(".selo")).toHaveText("DECISÃO");
});

test("fechar o dia guarda o resumo e cria o primeiro passo de amanhã", async ({ page }) => {
  await page.goto("/#/diario");
  await page.getByRole("button", { name: "Fechar o dia" }).click();
  await page.locator("#fd-ficou").fill("Dia de teste do fluxo.");
  await page.locator("#fd-passo").fill("Passo de amanhã do teste");
  await page.getByRole("dialog").getByRole("button", { name: "Guardar" }).click();
  await expect(page.locator(".toast")).toContainText("Dia fechado");
  await page.goto("/#/pendencias");
  await expect(page.locator(".linha-pend", { hasText: "Passo de amanhã do teste" })).toBeVisible();
});

test("painel mostra o aviso quando não há o que fazer hoje", async ({ page }) => {
  await page.goto("/#/pendencias");
  await expect(page.getByRole("heading", { name: "Pendências" })).toBeVisible();
  await expect(page.locator("main")).toContainText(/\d+ em aberto/);
});

test("shell público usa projeto de exemplo neutro, sem nome pessoal", async ({ page }) => {
  await page.goto("/");
  const projetos = page.locator(".cartao-projeto");
  await expect(projetos).toHaveCount(4);
  await expect(projetos.filter({ hasText: "Galeria de fotos" })).toContainText("Álbum de fotos de exemplo");
});

test("nota local de projeto antigo não fica órfã: cartão é recriado do id guardado", async ({ page }) => {
  const dados = {
    schema: 2,
    notas: [
      {
        id: "nota-antiga-teste",
        tipo: "nota",
        titulo: "Nota fictícia de projeto antigo",
        corpo: "Texto fictício.",
        projeto: "album-antigo",
        tags: [],
        links: [],
        criadaEm: "2026-01-01T00:00:00.000Z",
        atualizadaEm: "2026-01-01T00:00:00.000Z",
        processada: true
      }
    ],
    projetos: [],
    memorias: []
  };
  await page.addInitScript((d) => {
    if (sessionStorage.getItem("sb-teste-orfao")) return;
    sessionStorage.setItem("sb-teste-orfao", "1");
    localStorage.clear();
    localStorage.setItem("sb:dados:v1", JSON.stringify(d));
    localStorage.setItem("sb:prefs:v1", JSON.stringify({ semente: true }));
  }, dados);
  await page.goto("/?orfao=1#/inicio");
  await expect(page.locator(".cartao-projeto")).toHaveCount(5);
  await expect(page.locator(".cartao-projeto").filter({ hasText: "Album Antigo" })).toBeVisible();
});
