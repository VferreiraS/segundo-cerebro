// Atividades ao vivo (v4): painel lê atividades.json, atualiza por polling e trata o JSON como hostil.
//
// CONTRATO testado (frente 5, escrito antes de js/atividades.js existir):
//   - window.AtividadesAoVivo.montar(elemento) monta o painel dentro do elemento dado;
//   - a busca é para "atividades.json" (mesma origem; query de cache-busting é aceita);
//   - polling a cada 30s, sem recarregar a página;
//   - erro de rede/HTTP/JSON inválido mostra estado honesto (não inventa atividade, não quebra);
//   - todo texto do JSON é escapado (textContent), nunca innerHTML: XSS vira texto inerte.
//
// ESQUEMA do feed (js/atividades.js, frente 3): { "geradoEm": "<ISO>",
//   "ativos": [ { "projeto", "etapa", "status", "progresso", "atualizadoEm" } ],
//   "historico": [ { "projeto", "etapa", "concluidoEm" } ] }
// A leitura é tolerante a aliases (atividades/itens/titulo/descricao); o mock preenche
// os canônicos e os aliases com o mesmo conteúdo sentinela.
//
// O relógio falso do Playwright (page.clock) avança os 30s do polling sem esperar de verdade.
// Nota: a CSP do index.html (script-src 'self') já bloquearia handler inline; por isso o teste
// de XSS também afirma a estrutura (nenhum <img>/<script>/<svg> criado), que é a prova do escape.
import { test, expect } from "@playwright/test";

const POLLING_MS = 30000;

// Sem service worker nestes testes: o SW atual é cache-first com ignoreSearch e
// (a) fura o route mock, (b) serviria o atividades.json velho para sempre no polling.
// O último teste do arquivo cobre o SW de verdade e fica vermelho até a montagem
// excluir atividades.json do cache do sw.js.
test.use({ serviceWorkers: "block" });

function atividade(texto, extra = {}) {
  const agora = new Date().toISOString();
  return {
    id: `teste-${texto}`,
    titulo: texto,
    texto,
    descricao: texto,
    detalhe: texto,
    resumo: texto,
    projeto: texto,
    etapa: texto,
    missao: texto,
    frente: "Frente de exemplo",
    status: "em andamento",
    estado: "em andamento",
    quando: agora,
    data: agora,
    hora: agora,
    criadoEm: agora,
    atualizadoEm: agora,
    ...extra
  };
}

function feed(...itens) {
  const agora = new Date().toISOString();
  return { atualizadoEm: agora, geradoEm: agora, ativos: itens, historico: [], atividades: itens, itens };
}

// Intercepta atividades.json (com ou sem query) e devolve um controle mutável do mock:
// trocar `controle.resposta` muda o que o próximo polling recebe, sem recarregar a página.
async function interceptarFeed(page, respostaInicial) {
  const controle = { resposta: respostaInicial, pedidos: [] };
  await page.route("**/atividades.json*", async (route) => {
    controle.pedidos.push(route.request().url());
    const r = controle.resposta;
    if (r?.abortar) return route.abort("failed");
    if (r?.status) {
      return route.fulfill({ status: r.status, contentType: "text/plain", body: r.corpo || "erro" });
    }
    if (typeof r?.corpoBruto === "string") {
      return route.fulfill({ status: 200, contentType: "application/json", body: r.corpoBruto });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "cache-control": "no-store" },
      body: JSON.stringify(r)
    });
  });
  return controle;
}

// Abre o painel, garante o módulo (via index.html se a integração já ligou o <script>,
// senão carregando js/atividades.js direto) e monta num elemento próprio do teste.
async function montarPainel(page) {
  await page.goto("/");
  const jaCarregado = await page.evaluate(() => typeof window.AtividadesAoVivo?.montar === "function");
  if (!jaCarregado) {
    try {
      await page.addScriptTag({ url: "/js/atividades.js" });
    } catch {
      throw new Error(
        "js/atividades.js não carregou e window.AtividadesAoVivo.montar não existe: " +
          "a frente 3/montagem ainda não entregou o módulo do contrato."
      );
    }
  }
  await page.evaluate(() => {
    const el = document.createElement("section");
    el.id = "atividades-teste";
    el.setAttribute("aria-label", "Atividades ao vivo (teste)");
    document.body.appendChild(el);
    window.__marcadorSemReload = "vivo";
    window.AtividadesAoVivo.montar(el);
  });
  return page.locator("#atividades-teste");
}

function vigiarErros(page) {
  const erros = [];
  page.on("pageerror", (e) => erros.push(String(e)));
  page.on("dialog", (d) => {
    erros.push(`dialog inesperado: ${d.message()}`);
    d.dismiss();
  });
  return erros;
}

test("renderiza atividades a partir do atividades.json interceptado", async ({ page }) => {
  const erros = vigiarErros(page);
  const controle = await interceptarFeed(page, feed(atividade("ATIVIDADE-ALFA-TESTE")));
  const painel = await montarPainel(page);

  await expect(painel).toContainText("ATIVIDADE-ALFA-TESTE");
  await expect(painel).toContainText(/em andamento/i);
  expect(controle.pedidos.length).toBeGreaterThan(0);
  for (const url of controle.pedidos) {
    const u = new URL(url);
    expect(u.origin).toBe(new URL(page.url()).origin); // mesma origem, nada externo
    expect(u.pathname.endsWith("/atividades.json")).toBe(true);
  }
  expect(erros).toEqual([]);
});

test("polling de 30s atualiza sem reload quando o feed muda", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.clock.install();
  const controle = await interceptarFeed(page, feed(atividade("ATIVIDADE-ALFA-TESTE")));
  const painel = await montarPainel(page);
  await expect(painel).toContainText("ATIVIDADE-ALFA-TESTE");
  const pedidosAntes = controle.pedidos.length;

  controle.resposta = feed(atividade("ATIVIDADE-BETA-TESTE"));
  await page.clock.fastForward(POLLING_MS + 1000);

  await expect(painel).toContainText("ATIVIDADE-BETA-TESTE");
  await expect(painel).not.toContainText("ATIVIDADE-ALFA-TESTE");
  expect(controle.pedidos.length).toBeGreaterThan(pedidosAntes);
  // Sem reload: o marcador posto antes do polling continua na mesma página.
  expect(await page.evaluate(() => window.__marcadorSemReload)).toBe("vivo");
  expect(erros).toEqual([]);
});

test("erro de rede mostra estado honesto e se recupera no polling seguinte", async ({ page }) => {
  const erros = vigiarErros(page);
  await page.clock.install();
  const controle = await interceptarFeed(page, { abortar: true });
  const painel = await montarPainel(page);

  // Honesto: avisa que não conseguiu, não inventa atividade nem finge estar ao vivo.
  await expect(painel).toContainText(/não consegui|não foi possível|sem conexão|sem leitura|indisponível|erro|tentando/i);
  await expect(painel).not.toContainText("ATIVIDADE-ALFA-TESTE");

  controle.resposta = feed(atividade("ATIVIDADE-ALFA-TESTE"));
  await page.clock.fastForward(POLLING_MS + 1000);
  await expect(painel).toContainText("ATIVIDADE-ALFA-TESTE");
  expect(erros).toEqual([]);
});

test("HTTP 500 e JSON inválido mostram estado honesto, sem quebrar a página", async ({ page }) => {
  const erros = vigiarErros(page);
  const controle = await interceptarFeed(page, { status: 500 });
  const painel = await montarPainel(page);
  await expect(painel).toContainText(/não consegui|não foi possível|sem leitura|indisponível|erro|tentando/i);

  controle.resposta = { corpoBruto: "isto não é json {{{" };
  await page.evaluate(() => {
    const el = document.createElement("section");
    el.id = "atividades-teste-2";
    document.body.appendChild(el);
    window.AtividadesAoVivo.montar(el);
  });
  await expect(page.locator("#atividades-teste-2")).toContainText(/não consegui|não foi possível|sem leitura|indisponível|erro|tentando/i);
  expect(erros).toEqual([]);
});

test("feed vazio mostra estado vazio honesto, não erro", async ({ page }) => {
  const erros = vigiarErros(page);
  await interceptarFeed(page, feed());
  const painel = await montarPainel(page);
  await expect(painel).toContainText(/nenhum|nenhuma|sem atividades|nada (por aqui|agora)/i);
  expect(erros).toEqual([]);
});

test("feed velho não finge estar ao vivo: selo mostra desatualizado", async ({ page }) => {
  const erros = vigiarErros(page);
  const velho = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const f = feed(atividade("ATIVIDADE-ALFA-TESTE", { atualizadoEm: velho, data: velho }));
  f.geradoEm = velho;
  f.atualizadoEm = velho;
  await interceptarFeed(page, f);
  const painel = await montarPainel(page);
  await expect(painel).toContainText("ATIVIDADE-ALFA-TESTE");
  const selo = painel.locator('[data-testid="atividades-selo"]');
  await expect(selo).not.toHaveAttribute("data-estado", "ao-vivo");
  await expect(selo).toContainText(/feed de|sem data/i);
  expect(erros).toEqual([]);
});

test("XSS no JSON não executa: payload vira texto escapado", async ({ page }) => {
  const erros = vigiarErros(page);
  const payloadImg = '<img src=x onerror="window.__xssAtividades=1">';
  const payloadSvg = '<svg onload="window.__xssAtividades=2"></svg>';
  const payloadScript = "<script>window.__xssAtividades=3</script>";
  await interceptarFeed(
    page,
    feed(
      atividade(payloadImg, {
        projeto: payloadSvg,
        frente: payloadScript,
        status: payloadImg,
        estado: payloadImg,
        link: "javascript:window.__xssAtividades=4",
        url: "javascript:window.__xssAtividades=4",
        href: "javascript:window.__xssAtividades=4"
      })
    )
  );
  const painel = await montarPainel(page);

  // O texto aparece (escapado), mas nenhum elemento do payload é criado nem executa.
  await expect(painel).toContainText(payloadImg);
  await expect(painel.locator("img, script, svg, iframe, object, embed")).toHaveCount(0);
  await expect(painel.locator("a[href^='javascript:']")).toHaveCount(0);
  await expect(painel.locator("[onerror], [onload], [onclick]")).toHaveCount(0);
  expect(await page.evaluate(() => window.__xssAtividades)).toBeUndefined();
  expect(erros).toEqual([]);
});

test.describe("service worker x feed ao vivo", () => {
  test.use({ serviceWorkers: "allow" });

  test("SW não cacheia atividades.json, senão o polling lê feed velho para sempre", async ({ page }) => {
    await interceptarFeed(page, feed(atividade("ATIVIDADE-ALFA-TESTE")));
    await page.goto("/");
    await page
      .waitForFunction(() => navigator.serviceWorker?.controller !== null, null, { timeout: 15000 })
      .catch(() => {});
    await page.reload();
    const painel = await montarPainel(page);
    await expect(painel).toContainText(/atividades|feed/i);
    await page.waitForTimeout(1500); // dá tempo de um cache.put indevido acontecer
    const cacheados = await page.evaluate(async () => {
      const urls = [];
      for (const nome of await caches.keys()) {
        const cache = await caches.open(nome);
        for (const req of await cache.keys()) urls.push(req.url);
      }
      return urls.filter((u) => u.includes("atividades.json"));
    });
    expect(cacheados).toEqual([]);
  });
});
