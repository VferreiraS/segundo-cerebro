/*
 * Atividades ao vivo (v4): painel que lê `atividades.json` da mesma origem,
 * com polling de 30 s, sem recarregar a página.
 *
 * Regras de honestidade:
 * - O selo "ao vivo" só pulsa quando o feed tem data (geradoEm/atualizadoEm
 *   ou a atualização mais recente de um item) de menos de 10 minutos.
 *   Feed sem data = selo parado "sem data do feed", nunca "ao vivo".
 * - Erro/offline não apaga o que já foi lido: mostra o último dado bom com
 *   aviso e a hora da última leitura. Sem nenhuma leitura, diz isso.
 * - Todo texto vindo do JSON entra só por textContent (nunca innerHTML),
 *   com caracteres de controle/bidi removidos e tamanho limitado.
 *
 * API: window.AtividadesAoVivo.montar(el[, opcoes]) -> { parar, atualizar }
 *      window.AtividadesAoVivo.parar() / .atualizar() / .estado()
 * Montar de novo substitui a instância anterior (a tela de início é
 * redesenhada a cada navegação). Se o elemento sair do DOM depois de ter
 * entrado, o polling para sozinho.
 */
(function () {

  const INTERVALO_MS = 30000;
  const FRESCO_MS = 10 * 60 * 1000;
  const TIMEOUT_MS = 10000;
  const MAX_ATIVOS = 20;
  const MAX_HISTORICO = 8;

  let instancia = null;

  /* ---------- texto seguro ---------- */

  function ehControle(ch) {
    const c = ch.charCodeAt(0);
    return c <= 0x08 || c === 0x0b || c === 0x0c || (c >= 0x0e && c <= 0x1f) || c === 0x7f || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069);
  }

  /** Texto do JSON é hostil: sem controle/bidi, com limite de tamanho. */
  function texto(valor, max) {
    let saida = "";
    for (const ch of String(valor ?? "")) {
      if (!ehControle(ch)) saida += ch;
    }
    saida = saida.replace(/\s+/g, " ").trim();
    const limite = max || 160;
    return saida.length > limite ? `${saida.slice(0, limite - 1).trimEnd()}…` : saida;
  }

  /** Escape para quem precisar montar string; aqui o DOM usa textContent. */
  function escapeHtml(valor) {
    return String(valor ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /** Cria elemento; filhos string viram nó de texto, nunca HTML. */
  function el(tag, attrs, ...filhos) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [chave, valor] of Object.entries(attrs)) {
        if (valor === null || valor === undefined || valor === false) continue;
        if (chave === "class") node.className = valor;
        else if (chave === "text") node.textContent = String(valor);
        else if (chave === "dataset") Object.assign(node.dataset, valor);
        else if (chave.startsWith("on") && typeof valor === "function") node.addEventListener(chave.slice(2), valor);
        else node.setAttribute(chave, valor === true ? "" : String(valor));
      }
    }
    for (const filho of filhos.flat(Infinity)) {
      if (filho === null || filho === undefined || filho === false) continue;
      node.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
    }
    return node;
  }

  /* ---------- datas ---------- */

  function dataValida(valor) {
    if (!valor) return null;
    const d = new Date(valor);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const pad = (n) => String(n).padStart(2, "0");

  function hora(d) {
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  /** "agora", "há 5 min", "há 2 h", "ontem", "há 3 dias", "26/12/2026". */
  function relativo(d, agora) {
    if (!d) return "";
    const minutos = Math.round((agora - d.getTime()) / 60000);
    if (minutos < 1) return "agora";
    if (minutos < 60) return `há ${minutos} min`;
    const horas = Math.round(minutos / 60);
    if (horas < 24) return `há ${horas} h`;
    const dias = Math.round(minutos / 1440);
    if (dias === 1) return "ontem";
    if (dias < 7) return `há ${dias} dias`;
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  }

  /* ---------- leitura tolerante do feed ---------- */

  function primeiroTexto(item, chaves, max) {
    for (const chave of chaves) {
      const v = texto(item[chave], max);
      if (v) return v;
    }
    return "";
  }

  function primeiraData(item, chaves) {
    for (const chave of chaves) {
      const d = dataValida(item[chave]);
      if (d) return d;
    }
    return null;
  }

  /** Percentual 0–100, ou null quando o feed não informa (nunca inventa). */
  function percentual(item) {
    for (const chave of ["progresso", "percentual", "porcentagem", "pct"]) {
      const bruto = item[chave];
      if (bruto === null || bruto === undefined || bruto === "") continue;
      const n = Number(String(bruto).replace("%", "").replace(",", "."));
      if (!Number.isFinite(n)) continue;
      const pct = n > 0 && n <= 1 ? n * 100 : n;
      return Math.min(100, Math.max(0, Math.round(pct)));
    }
    const feitas = Number(item.etapasConcluidas ?? item.etapasFeitas ?? item.concluidas ?? item.feitas);
    const total = Number(item.etapasTotal ?? item.totalEtapas ?? item.total);
    if (Number.isFinite(feitas) && Number.isFinite(total) && total > 0) {
      return Math.min(100, Math.max(0, Math.round((feitas / total) * 100)));
    }
    return null;
  }

  const STATUS_CONCLUIDO = ["concluido", "concluida", "feito", "feita", "done", "completed", "finalizado", "finalizada", "pronto", "pronta"];
  const STATUS_PARADO = ["parado", "pausado", "bloqueado", "aguardando", "esperando", "pendente"];

  function normalizarStatus(item) {
    const bruto = texto(item.status || item.estado, 40)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
    if (STATUS_CONCLUIDO.includes(bruto)) return "concluido";
    if (STATUS_PARADO.includes(bruto)) return "parado";
    if (bruto) return "ativo";
    return item.concluidoEm || item.finalizadoEm ? "concluido" : "ativo";
  }

  function normalizarItem(item) {
    if (!item || typeof item !== "object") return null;
    const projeto = primeiroTexto(item, ["projeto", "titulo", "nome", "trabalho", "missao"], 120);
    if (!projeto) return null;
    const status = normalizarStatus(item);
    return {
      projeto,
      etapa: primeiroTexto(item, ["etapa", "detalhe", "descricao", "resumo", "fazendo", "atual"], 200),
      status,
      progresso: status === "concluido" ? (percentual(item) ?? 100) : percentual(item),
      atualizadoEm: primeiraData(item, ["atualizadoEm", "atualizado_em", "updatedAt", "em", "data", "timestamp"]),
      concluidoEm: primeiraData(item, ["concluidoEm", "concluido_em", "finalizadoEm", "completedAt"])
    };
  }

  function listaDe(fonte, chaves) {
    for (const chave of chaves) {
      if (Array.isArray(fonte[chave])) return fonte[chave];
    }
    return null;
  }

  /**
   * Aceita o formato esperado ({ geradoEm, ativos: [], historico: [] }) e
   * variações razoáveis (trabalhos/atividades/concluidos, ou array na raiz
   * dividido pelo status de cada item).
   */
  function normalizarFeed(bruto) {
    const fonte = Array.isArray(bruto) ? { itens: bruto } : bruto && typeof bruto === "object" ? bruto : null;
    if (!fonte) throw new Error("formato inesperado");

    const dataFeed = primeiraData(fonte, ["geradoEm", "gerado_em", "atualizadoEm", "atualizado_em", "generatedAt", "timestamp", "em"]);

    const listaAtivos = listaDe(fonte, ["ativos", "trabalhosAtivos", "emAndamento"]);
    const listaHistorico = listaDe(fonte, ["historico", "concluidos", "concluidas", "recentes", "finalizados"]);
    const listaGeral = listaDe(fonte, ["trabalhos", "atividades", "itens", "items"]);

    // O feed real traz "atividades" (geral) E "historico" juntos: os ativos
    // saem da lista geral/ativos e o histórico é a lista própria, mais os
    // projetos já concluídos da lista geral (sem duplicar projeto+etapa).
    const fonteAtivos = listaAtivos || listaGeral;
    if (!fonteAtivos && !listaHistorico) throw new Error("sem lista de atividades");
    const todos = (fonteAtivos || []).map(normalizarItem).filter(Boolean);
    const ativos = todos.filter((i) => i.status !== "concluido");
    const historico = (listaHistorico || []).map(normalizarItem).filter(Boolean);
    const vistos = new Set(historico.map((i) => `${i.projeto}|${i.etapa}`));
    for (const item of todos) {
      if (item.status === "concluido" && !vistos.has(`${item.projeto}|${item.etapa}`)) historico.push(item);
    }

    const quando = (i) => (i.concluidoEm || i.atualizadoEm)?.getTime() || 0;
    ativos.sort((a, b) => quando(b) - quando(a));
    historico.sort((a, b) => quando(b) - quando(a));

    const maisRecente = [...ativos, ...historico].reduce((max, i) => Math.max(max, quando(i)), 0);
    return {
      dataFeed: dataFeed || (maisRecente ? new Date(maisRecente) : null),
      ativos: ativos.slice(0, MAX_ATIVOS),
      historico: historico.slice(0, MAX_HISTORICO)
    };
  }

  /* ---------- desenho ---------- */

  function barraProgresso(item) {
    if (item.progresso === null) {
      return el(
        "div",
        { class: "atividades-progresso" },
        el("div", { class: "atividades-barra atividades-barra-sem-numero", "aria-hidden": "true" }),
        el("span", { class: "atividades-pct mono", text: "sem %" })
      );
    }
    const preenchimento = el("div", { class: "atividades-barra-preenchimento" });
    preenchimento.style.width = `${item.progresso}%`;
    return el(
      "div",
      { class: "atividades-progresso" },
      el(
        "div",
        {
          class: "atividades-barra",
          role: "progressbar",
          "aria-label": `Progresso de ${item.projeto}`,
          "aria-valuemin": "0",
          "aria-valuemax": "100",
          "aria-valuenow": String(item.progresso)
        },
        preenchimento
      ),
      el("span", { class: "atividades-pct mono", text: `${item.progresso}%` })
    );
  }

  function cartaoAtivo(item, agora) {
    const rotuloStatus = item.status === "parado" ? "parado" : "em andamento";
    return el(
      "li",
      { class: "atividades-item", dataset: { testid: "atividade-ativa", status: item.status } },
      el(
        "div",
        { class: "atividades-item-topo" },
        el("span", { class: "atividades-projeto", text: item.projeto }),
        el("span", { class: `atividades-status atividades-status-${item.status}`, text: rotuloStatus })
      ),
      item.etapa ? el("p", { class: "atividades-etapa", text: item.etapa }) : null,
      barraProgresso(item),
      el("p", {
        class: "atividades-quando meta",
        text: item.atualizadoEm ? `Atualizado ${relativo(item.atualizadoEm, agora)} · ${hora(item.atualizadoEm)}` : "Sem hora de atualização no feed"
      })
    );
  }

  function itemHistorico(item, agora) {
    const quando = item.concluidoEm || item.atualizadoEm;
    return el(
      "li",
      { class: "atividades-historico-item", dataset: { testid: "atividade-concluida" } },
      el("span", { class: "atividades-check", "aria-hidden": "true", text: "✓" }),
      el(
        "span",
        { class: "atividades-historico-corpo" },
        el("span", { class: "atividades-historico-projeto", text: item.projeto }),
        item.etapa ? el("span", { class: "atividades-historico-etapa", text: item.etapa }) : null
      ),
      el("span", { class: "atividades-quando meta mono", text: quando ? relativo(quando, agora) : "" })
    );
  }

  /* ---------- instância / polling ---------- */

  function montar(raiz, opcoes) {
    if (!raiz || !(raiz instanceof Element)) throw new Error("AtividadesAoVivo.montar(el): elemento inválido");
    if (instancia) instancia.parar();

    const op = opcoes || {};
    const urlBase = texto(op.url, 300) || "atividades.json";
    const intervalo = Number(op.intervaloMs) > 0 ? Number(op.intervaloMs) : INTERVALO_MS;

    const estado = {
      feed: null, // último feed bom já normalizado
      ultimaLeitura: null, // Date da última leitura com sucesso
      erro: null, // texto do último erro, ou null
      buscando: false,
      jaEsteveNoDom: false
    };

    let timer = null;
    let controlador = null;
    let parado = false;

    function fresco(agora) {
      return Boolean(estado.feed?.dataFeed) && agora - estado.feed.dataFeed.getTime() < FRESCO_MS && !estado.erro;
    }

    function selo(agora) {
      if (estado.erro && !estado.feed) return el("span", { class: "atividades-selo atividades-selo-erro", dataset: { testid: "atividades-selo", estado: "erro" }, text: "sem leitura" });
      if (estado.erro) return el("span", { class: "atividades-selo atividades-selo-erro", dataset: { testid: "atividades-selo", estado: "erro" }, text: "não atualizou" });
      if (!estado.feed) return el("span", { class: "atividades-selo", dataset: { testid: "atividades-selo", estado: "carregando" }, text: "lendo…" });
      if (!estado.feed.dataFeed) return el("span", { class: "atividades-selo", dataset: { testid: "atividades-selo", estado: "sem-data" }, text: "sem data do feed" });
      if (fresco(agora)) {
        return el(
          "span",
          { class: "atividades-selo atividades-selo-vivo", dataset: { testid: "atividades-selo", estado: "ao-vivo" } },
          el("span", { class: "atividades-ponto", "aria-hidden": "true" }),
          "ao vivo"
        );
      }
      return el("span", {
        class: "atividades-selo atividades-selo-velho",
        dataset: { testid: "atividades-selo", estado: "desatualizado" },
        text: `feed de ${relativo(estado.feed.dataFeed, agora)}`
      });
    }

    function avisoErro(agora) {
      if (!estado.erro) return null;
      const offline = typeof navigator !== "undefined" && navigator.onLine === false;
      const motivo = offline ? "Você está offline." : `Não consegui ler as atividades (${estado.erro}).`;
      const leitura = estado.ultimaLeitura
        ? ` Mostrando a última leitura, de ${relativo(estado.ultimaLeitura, agora)} (${hora(estado.ultimaLeitura)}).`
        : " Ainda não houve nenhuma leitura nesta sessão.";
      return el(
        "div",
        { class: "atividades-aviso", role: "status", dataset: { testid: "atividades-erro" } },
        el("p", { text: `${motivo}${leitura}` }),
        el("button", { type: "button", class: "btn btn-mini", text: "Tentar de novo", onclick: () => buscar() })
      );
    }

    function desenhar() {
      const agora = Date.now();
      const feed = estado.feed;
      const filhos = [
        el(
          "div",
          { class: "atividades-topo" },
          el("h3", { class: "h-grupo atividades-titulo", text: "Atividades ao vivo" }),
          selo(agora)
        ),
        avisoErro(agora)
      ];

      if (!feed && !estado.erro) {
        filhos.push(el("p", { class: "meta", text: "Lendo as atividades da equipe…" }));
      } else if (feed) {
        if (feed.ativos.length) {
          filhos.push(el("ul", { class: "atividades-lista", "aria-label": "Trabalhos em andamento" }, feed.ativos.map((i) => cartaoAtivo(i, agora))));
        } else {
          filhos.push(el("p", { class: "meta", dataset: { testid: "atividades-vazio" }, text: "Nenhum trabalho em andamento no feed agora." }));
        }
        if (feed.historico.length) {
          filhos.push(
            el("h4", { class: "atividades-subtitulo", text: "Concluído recentemente" }),
            el("ul", { class: "atividades-historico", "aria-label": "Histórico recente" }, feed.historico.map((i) => itemHistorico(i, agora)))
          );
        }
        filhos.push(
          el("p", {
            class: "atividades-rodape meta",
            text: [
              feed.dataFeed ? `Feed gerado ${relativo(feed.dataFeed, agora)} (${hora(feed.dataFeed)})` : "Feed sem data de geração",
              estado.ultimaLeitura ? `lido ${relativo(estado.ultimaLeitura, agora)}` : null,
              "atualiza sozinho a cada 30 s"
            ]
              .filter(Boolean)
              .join(" · ")
          })
        );
      }

      raiz.replaceChildren(
        el(
          "section",
          {
            class: "atividades",
            dataset: { testid: "atividades-ao-vivo" },
            "aria-label": "Atividades ao vivo",
            "aria-live": "polite"
          },
          filhos
        )
      );
    }

    async function buscar() {
      if (parado || estado.buscando) return;
      if (document.hidden) return; // aba oculta: pausa; volta com leitura imediata
      estado.buscando = true;
      controlador = typeof window.AbortController !== "undefined" ? new window.AbortController() : null;
      const limite = controlador ? setTimeout(() => controlador.abort(), TIMEOUT_MS) : null;
      try {
        const separador = urlBase.includes("?") ? "&" : "?";
        const resposta = await fetch(`${urlBase}${separador}t=${Date.now()}`, {
          cache: "no-store",
          credentials: "same-origin",
          headers: { Accept: "application/json" },
          signal: controlador ? controlador.signal : undefined
        });
        if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
        estado.feed = normalizarFeed(await resposta.json());
        estado.ultimaLeitura = new Date();
        estado.erro = null;
      } catch (e) {
        estado.erro = e && e.name === "AbortError" ? "tempo esgotado" : texto(e?.message, 80) || "erro de rede";
      } finally {
        if (limite) clearTimeout(limite);
        estado.buscando = false;
        controlador = null;
        if (!parado) desenhar();
      }
    }

    function agendar() {
      if (timer) clearInterval(timer);
      timer = null;
      if (parado || document.hidden) return;
      timer = setInterval(() => {
        // Saiu do DOM depois de ter entrado (navegou para outra tela): para.
        if (estado.jaEsteveNoDom && !raiz.isConnected) {
          parar();
          return;
        }
        if (raiz.isConnected) estado.jaEsteveNoDom = true;
        buscar();
      }, intervalo);
    }

    function aoMudarVisibilidade() {
      if (document.hidden) {
        if (timer) clearInterval(timer);
        timer = null;
      } else {
        buscar();
        agendar();
      }
    }

    function aoVoltarRede() {
      buscar();
    }

    function aoCairRede() {
      if (!estado.erro) estado.erro = "offline";
      desenhar();
    }

    function parar() {
      if (parado) return;
      parado = true;
      if (timer) clearInterval(timer);
      timer = null;
      if (controlador) controlador.abort();
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      window.removeEventListener("online", aoVoltarRede);
      window.removeEventListener("offline", aoCairRede);
      if (instancia === api) instancia = null;
    }

    const api = {
      parar,
      atualizar: () => buscar(),
      estado: () => ({
        temFeed: Boolean(estado.feed),
        fresco: fresco(Date.now()),
        erro: estado.erro,
        ultimaLeitura: estado.ultimaLeitura ? estado.ultimaLeitura.toISOString() : null,
        ativos: estado.feed ? estado.feed.ativos.length : 0,
        historico: estado.feed ? estado.feed.historico.length : 0
      })
    };

    instancia = api;
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    window.addEventListener("online", aoVoltarRede);
    window.addEventListener("offline", aoCairRede);
    desenhar();
    buscar();
    agendar();
    return api;
  }

  window.AtividadesAoVivo = {
    montar,
    parar: () => instancia?.parar(),
    atualizar: () => instancia?.atualizar(),
    estado: () => (instancia ? instancia.estado() : null),
    escapeHtml,
    INTERVALO_MS,
    FRESCO_MS
  };

  // Mesmo objeto no namespace do app, para a montagem usar o padrão da casa.
  window.SB ??= {};
  window.SB.atividadesAoVivo = window.AtividadesAoVivo;
})();
