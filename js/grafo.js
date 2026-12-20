/*
 * Grafo de conexões: canvas 2D próprio, sem biblioteca.
 * Layout por força precalculado (parada automática, sem animação em loop),
 * zoom 0.4×–2.5×, arrastar nó, arrastar fundo, filtros por tipo e lista acessível.
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;
  SB.views = SB.views || {};

  const LIMITE_NOS = 400;
  const GRUPOS_FILTRO = [
    { chave: "projetos", rotulo: "Projetos" },
    { chave: "decisoes", rotulo: "Decisões" },
    { chave: "pendencias", rotulo: "Pendências" },
    { chave: "notas", rotulo: "Notas" },
    { chave: "diario", rotulo: "Diário" },
    { chave: "capturas", rotulo: "Capturas" }
  ];

  function grupoDoTipo(tipo) {
    if (tipo === "decisao") return "decisoes";
    if (tipo === "pendencia") return "pendencias";
    if (tipo === "diario") return "diario";
    if (tipo === "captura") return "capturas";
    return "notas";
  }

  /** Nós e arestas a partir das notas visíveis e dos projetos. */
  function construir(filtro) {
    const visiveis = filtro || new Set(GRUPOS_FILTRO.map((g) => g.chave));
    const nodos = [];
    const porId = new Map();
    const incluir = (nd) => {
      porId.set(nd.id, nd);
      nodos.push(nd);
    };
    if (visiveis.has("projetos")) {
      for (const p of SB.store.projetos()) incluir({ id: `p:${p.id}`, rotulo: p.nome, tipo: "projeto", cor: p.cor, projeto: p, grau: 0 });
    }
    for (const n of SB.store.notas()) {
      if (n.arquivada) continue;
      if (!visiveis.has(grupoDoTipo(n.tipo))) continue;
      incluir({ id: n.id, rotulo: n.titulo, tipo: n.tipo, nota: n, grau: 0 });
    }
    const arestas = [];
    const ligar = (a, b) => {
      if (!porId.has(a) || !porId.has(b) || a === b) return;
      arestas.push([a, b]);
      porId.get(a).grau += 1;
      porId.get(b).grau += 1;
    };
    for (const n of SB.store.notas()) {
      if (!porId.has(n.id)) continue;
      const c = SB.store.conexoes(n);
      for (const destino of c.saida) ligar(n.id, destino);
      if (n.projeto) ligar(n.id, `p:${n.projeto}`);
    }
    // Remove arestas duplicadas (a→b e b→a contam como uma).
    const vistas = new Set();
    const unicas = arestas.filter(([a, b]) => {
      const chave = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (vistas.has(chave)) return false;
      vistas.add(chave);
      return true;
    });
    // Limite de desempenho: mantém os nós mais conectados.
    let final = nodos;
    if (nodos.length > LIMITE_NOS) {
      final = [...nodos].sort((a, b) => b.grau - a.grau).slice(0, LIMITE_NOS);
    }
    const ids = new Set(final.map((x) => x.id));
    return {
      nodos: final,
      arestas: unicas.filter(([a, b]) => ids.has(a) && ids.has(b)),
      truncado: nodos.length > LIMITE_NOS
    };
  }

  /** Layout de força (Fruchterman–Reingold simplificado), precalculado. */
  function layout(nodos, arestas) {
    const n = nodos.length;
    if (!n) return;
    nodos.forEach((nd, i) => {
      const angulo = (2 * Math.PI * i) / n;
      nd.x = Math.cos(angulo) * 300 + ((i * 37) % 11) - 5;
      nd.y = Math.sin(angulo) * 300 + ((i * 53) % 13) - 6;
      nd.vx = 0;
      nd.vy = 0;
    });
    const indice = new Map(nodos.map((nd, i) => [nd.id, i]));
    const k = Math.sqrt((1000 * 1000) / Math.max(n, 1)) * 0.9;
    let temperatura = 120;
    const iteracoes = n > 250 ? 120 : 220;
    for (let it = 0; it < iteracoes; it += 1) {
      for (const nd of nodos) {
        nd.vx = 0;
        nd.vy = 0;
      }
      for (let i = 0; i < n; i += 1) {
        for (let j = i + 1; j < n; j += 1) {
          const a = nodos[i];
          const b = nodos[j];
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          const d2 = Math.max(dx * dx + dy * dy, 0.01);
          const d = Math.sqrt(d2);
          const forca = (k * k) / d;
          dx /= d;
          dy /= d;
          a.vx += dx * forca;
          a.vy += dy * forca;
          b.vx -= dx * forca;
          b.vy -= dy * forca;
        }
      }
      for (const [ia, ib] of arestas) {
        const a = nodos[indice.get(ia)];
        const b = nodos[indice.get(ib)];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d = Math.max(Math.sqrt(dx * dx + dy * dy), 0.01);
        const forca = (d * d) / k;
        a.vx -= (dx / d) * forca;
        a.vy -= (dy / d) * forca;
        b.vx += (dx / d) * forca;
        b.vy += (dy / d) * forca;
      }
      for (const nd of nodos) {
        nd.vx -= nd.x * 0.01;
        nd.vy -= nd.y * 0.01;
        const m = Math.max(Math.sqrt(nd.vx * nd.vx + nd.vy * nd.vy), 0.01);
        const passo = Math.min(m, temperatura);
        nd.x += (nd.vx / m) * passo;
        nd.y += (nd.vy / m) * passo;
      }
      temperatura *= 0.97;
    }
  }

  function corDoNo(nd) {
    const css = getComputedStyle(document.documentElement);
    const v = (nome) => css.getPropertyValue(nome).trim();
    if (nd.tipo === "projeto") return nd.cor;
    if (nd.tipo === "decisao") return v("--accent");
    if (nd.tipo === "pendencia") return v("--warn");
    if (nd.tipo === "diario" || nd.tipo === "link") return v("--link");
    if (nd.tipo === "captura") return v("--text-3");
    return v("--text-2");
  }

  function linkDoNo(nd) {
    if (nd.tipo === "projeto") return `#/projeto/${encodeURIComponent(nd.projeto.id)}`;
    return `#/nota/${encodeURIComponent(nd.nota.id)}`;
  }

  // ---------------------------------------------------------------- Tela do grafo
  SB.views.grafo = function viewGrafo(main) {
    const filtro = new Set(GRUPOS_FILTRO.map((g) => g.chave));
    let dados = construir(filtro);
    layout(dados.nodos, dados.arestas);
    const estado = { zoom: 1, panX: 0, panY: 0, selecionado: null, arrasto: null, modo: "mapa" };
    const reduzirMovimento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const canvas = SB.el("canvas", {
      id: "grafo-canvas",
      tabindex: "0",
      role: "img",
      "aria-label": `Mapa de conexões: ${dados.nodos.length} nós. A mesma informação está na lista abaixo.`,
      class: "grafo-canvas",
      "data-reduzido": reduzirMovimento ? "1" : "0"
    });
    const painel = SB.el("aside", { id: "grafo-painel", class: "grafo-painel", "aria-live": "polite", "aria-label": "Nó selecionado" });
    const lista = SB.el("ul", { id: "grafo-lista", class: "lista-simples", hidden: true, "aria-label": "Conexões em lista" });
    const info = SB.el("p", { class: "meta", id: "grafo-info", role: "status" });

    const desenharLista = () => {
      lista.replaceChildren();
      if (!dados.nodos.length) {
        lista.append(SB.el("li", { class: "meta", text: "Seu grafo nasce das primeiras conexões." }));
        return;
      }
      const porId = new Map(dados.nodos.map((nd) => [nd.id, nd]));
      for (const nd of dados.nodos) {
        const vizinhos = dados.arestas
          .filter(([a, b]) => a === nd.id || b === nd.id)
          .map(([a, b]) => porId.get(a === nd.id ? b : a))
          .filter(Boolean);
        lista.append(
          SB.el("li", null,
            SB.el("a", { href: linkDoNo(nd), text: nd.rotulo }),
            SB.el("span", { class: "meta", text: ` · ${SB.ui.rotuloTipo(nd.tipo === "projeto" ? "nota" : nd.tipo)} · ${vizinhos.length} conexão(ões)` }),
            vizinhos.length ? SB.el("span", { class: "meta", text: ` — ${vizinhos.slice(0, 6).map((v) => v.rotulo).join(", ")}` }) : null
          )
        );
      }
    };

    const ajustarTela = () => {
      if (!dados.nodos.length) return;
      const xs = dados.nodos.map((nd) => nd.x);
      const ys = dados.nodos.map((nd) => nd.y);
      const largura = Math.max(...xs) - Math.min(...xs) + 120;
      const altura = Math.max(...ys) - Math.min(...ys) + 120;
      const w = canvas.clientWidth || 300;
      const h = canvas.clientHeight || 300;
      estado.zoom = Math.max(0.4, Math.min(2.5, Math.min(w / largura, h / altura)));
      estado.panX = -((Math.max(...xs) + Math.min(...xs)) / 2) * estado.zoom;
      estado.panY = -((Math.max(...ys) + Math.min(...ys)) / 2) * estado.zoom;
    };

    const tela = (nd) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      return { x: nd.x * estado.zoom + estado.panX + w / 2, y: nd.y * estado.zoom + estado.panY + h / 2 };
    };

    const vizinhosDe = (id) => {
      const set = new Set();
      for (const [a, b] of dados.arestas) {
        if (a === id) set.add(b);
        if (b === id) set.add(a);
      }
      return set;
    };

    const desenhar = () => {
      if (!canvas.isConnected) return; // a tela foi trocada: não desenha nem gasta CPU
      const ctx = canvas.getContext("2d");
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const css = getComputedStyle(document.documentElement);
      const linha = css.getPropertyValue("--line").trim();
      const texto = css.getPropertyValue("--text-2").trim();
      const acento = css.getPropertyValue("--accent").trim();
      const fundoNo = css.getPropertyValue("--bg-1").trim();
      const sel = estado.selecionado;
      const viz = sel ? vizinhosDe(sel) : null;
      const porId = new Map(dados.nodos.map((nd) => [nd.id, nd]));

      ctx.lineWidth = 1;
      for (const [a, b] of dados.arestas) {
        const A = porId.get(a);
        const B = porId.get(b);
        if (!A || !B) continue;
        const ativa = sel && (a === sel || b === sel);
        ctx.globalAlpha = sel ? (ativa ? 0.6 : 0.15) : 1;
        ctx.strokeStyle = ativa ? acento : linha;
        const pa = tela(A);
        const pb = tela(B);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      }
      for (const nd of dados.nodos) {
        const p = tela(nd);
        const raio = Math.min(14, 4 + Math.sqrt(nd.grau) * 2.2);
        const esmaecido = sel && nd.id !== sel && !(viz?.has(nd.id));
        ctx.globalAlpha = esmaecido ? 0.25 : 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, raio, 0, Math.PI * 2);
        ctx.fillStyle = fundoNo;
        ctx.fill();
        ctx.lineWidth = nd.id === sel ? 3 : 2;
        ctx.strokeStyle = corDoNo(nd);
        ctx.stroke();
        if (estado.zoom > 0.7 || nd.id === sel || (viz?.has(nd.id))) {
          ctx.fillStyle = texto;
          ctx.font = "12px system-ui, sans-serif";
          const rotulo = nd.rotulo.length > 24 ? `${nd.rotulo.slice(0, 23)}…` : nd.rotulo;
          ctx.fillText(rotulo, p.x + raio + 4, p.y + 4);
        }
      }
      ctx.globalAlpha = 1;
    };

    const selecionar = (id) => {
      estado.selecionado = id;
      painel.replaceChildren();
      const nd = dados.nodos.find((x) => x.id === id);
      if (!nd) {
        painel.append(SB.el("p", { class: "meta", text: "Toque em um nó para ver o resumo. Ou use a lista." }));
      } else {
        const porId = new Map(dados.nodos.map((x) => [x.id, x]));
        const vizinhos = [...vizinhosDe(id)].map((v) => porId.get(v)).filter(Boolean);
        const resumo = nd.nota ? SB.trecho(nd.nota.corpo || nd.nota.porque, 160) : nd.projeto.descricao;
        painel.append(
          SB.el("h2", { class: "h-grupo", text: nd.rotulo }),
          SB.el("p", { class: "meta", text: SB.ui.rotuloTipo(nd.tipo === "projeto" ? "nota" : nd.tipo) }),
          resumo ? SB.el("p", { class: "trecho", text: resumo }) : null,
          SB.el("p", { class: "meta", text: `${vizinhos.length} conexão(ões)` }),
          vizinhos.length ? SB.el("ul", { class: "lista-simples" }, vizinhos.map((v) => SB.el("li", null, SB.el("a", { href: linkDoNo(v), text: v.rotulo })))) : null,
          SB.el("a", { class: "btn btn-primario", href: linkDoNo(nd), text: "Abrir" })
        );
      }
      info.textContent = nd ? `Selecionado: ${nd.rotulo}` : "";
      desenhar();
    };

    const noNoPonto = (x, y) => {
      let melhor = null;
      let distMin = Infinity;
      for (const nd of dados.nodos) {
        const p = tela(nd);
        const raio = Math.min(14, 4 + Math.sqrt(nd.grau) * 2.2) + 6;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d <= raio && d < distMin) {
          melhor = nd;
          distMin = d;
        }
      }
      return melhor;
    };

    const posicaoLocal = (ev) => {
      const r = canvas.getBoundingClientRect();
      return { x: ev.clientX - r.left, y: ev.clientY - r.top };
    };

    canvas.addEventListener("pointerdown", (ev) => {
      const p = posicaoLocal(ev);
      const nd = noNoPonto(p.x, p.y);
      estado.arrasto = { modo: nd ? "no" : "fundo", nd, x0: p.x, y0: p.y, moveu: false };
      canvas.setPointerCapture(ev.pointerId);
    });
    canvas.addEventListener("pointermove", (ev) => {
      if (!estado.arrasto) return;
      const p = posicaoLocal(ev);
      const dx = p.x - estado.arrasto.x0;
      const dy = p.y - estado.arrasto.y0;
      if (Math.hypot(dx, dy) > 4) estado.arrasto.moveu = true;
      if (estado.arrasto.modo === "no") {
        estado.arrasto.nd.x += dx / estado.zoom;
        estado.arrasto.nd.y += dy / estado.zoom;
      } else {
        estado.panX += dx;
        estado.panY += dy;
      }
      estado.arrasto.x0 = p.x;
      estado.arrasto.y0 = p.y;
      desenhar();
    });
    const soltar = (ev) => {
      if (!estado.arrasto) return;
      const arr = estado.arrasto;
      estado.arrasto = null;
      if (!arr.moveu && arr.modo === "no") selecionar(arr.nd.id);
      if (!arr.moveu && arr.modo === "fundo") selecionar(null);
      if (canvas.hasPointerCapture?.(ev.pointerId)) canvas.releasePointerCapture(ev.pointerId);
    };
    canvas.addEventListener("pointerup", soltar);
    canvas.addEventListener("pointercancel", soltar);
    canvas.addEventListener(
      "wheel",
      (ev) => {
        ev.preventDefault();
        const p = posicaoLocal(ev);
        const antes = estado.zoom;
        const novo = Math.max(0.4, Math.min(2.5, antes * Math.exp(-ev.deltaY * 0.001)));
        // zoom em torno do cursor
        const mundoX = (p.x - canvas.clientWidth / 2 - estado.panX) / antes;
        const mundoY = (p.y - canvas.clientHeight / 2 - estado.panY) / antes;
        estado.zoom = novo;
        estado.panX = p.x - canvas.clientWidth / 2 - mundoX * novo;
        estado.panY = p.y - canvas.clientHeight / 2 - mundoY * novo;
        desenhar();
      },
      { passive: false }
    );
    canvas.addEventListener("keydown", (ev) => {
      const passo = 40;
      const teclas = { ArrowLeft: [passo, 0], ArrowRight: [-passo, 0], ArrowUp: [0, passo], ArrowDown: [0, -passo] };
      if (teclas[ev.key]) {
        ev.preventDefault();
        estado.panX += teclas[ev.key][0];
        estado.panY += teclas[ev.key][1];
        desenhar();
      } else if (ev.key === "+" || ev.key === "=") {
        estado.zoom = Math.min(2.5, estado.zoom * 1.2);
        desenhar();
      } else if (ev.key === "-") {
        estado.zoom = Math.max(0.4, estado.zoom / 1.2);
        desenhar();
      } else if (ev.key === "Escape") {
        selecionar(null);
      }
    });

    const botao = (texto, aoClicar, rotuloAcessivel) =>
      SB.el("button", { type: "button", class: "btn btn-mini", text: texto, "aria-label": rotuloAcessivel || texto, onclick: aoClicar });

    const botoesZoom = SB.el(
      "div",
      { class: "grafo-controles", role: "group", "aria-label": "Controles do grafo" },
      botao("+", () => { estado.zoom = Math.min(2.5, estado.zoom * 1.2); desenhar(); }, "Aproximar"),
      botao("−", () => { estado.zoom = Math.max(0.4, estado.zoom / 1.2); desenhar(); }, "Afastar"),
      botao("Centralizar", () => { ajustarTela(); desenhar(); })
    );

    const chips = GRUPOS_FILTRO.map((g) => {
      const b = SB.el("button", { type: "button", class: "chip", "aria-pressed": "true", text: g.rotulo });
      b.addEventListener("click", () => {
        const ativo = b.getAttribute("aria-pressed") !== "true";
        b.setAttribute("aria-pressed", String(ativo));
        if (ativo) filtro.add(g.chave);
        else filtro.delete(g.chave);
        dados = construir(filtro);
        layout(dados.nodos, dados.arestas);
        ajustarTela();
        estado.selecionado = null;
        desenharLista();
        selecionar(null);
      });
      return b;
    });

    const alternarModo = (modo) => {
      estado.modo = modo;
      canvas.hidden = modo !== "mapa";
      lista.hidden = modo !== "lista";
      botoesZoom.hidden = modo !== "mapa";
      abaMapa.setAttribute("aria-pressed", String(modo === "mapa"));
      abaLista.setAttribute("aria-pressed", String(modo === "lista"));
    };
    const abaMapa = SB.el("button", { type: "button", class: "chip", "aria-pressed": "true", text: "Mapa", onclick: () => alternarModo("mapa") });
    const abaLista = SB.el("button", { type: "button", class: "chip", "aria-pressed": "false", text: "Lista (acessível)", onclick: () => alternarModo("lista") });

    SB.ui.montar(
      main,
      SB.el("header", { class: "cabeca-tela" }, SB.el("h1", { text: "Grafo" }), SB.el("p", { class: "meta", text: "Suas notas e projetos, ligados entre si." })),
      SB.el("div", { class: "filtros", role: "group", "aria-label": "Mostrar tipos" }, chips),
      SB.el("div", { class: "filtros", role: "group", "aria-label": "Modo de visualização" }, abaMapa, abaLista),
      info,
      dados.truncado ? SB.el("p", { class: "meta", text: `Mostrando os ${LIMITE_NOS} nós mais conectados. Use os filtros para ver outros.` }) : null,
      dados.nodos.length
        ? SB.el("div", { class: "grafo-area" }, canvas, botoesZoom, painel, lista)
        : SB.el("div", { class: "grafo-area" }, SB.ui.vazio("Seu grafo nasce das primeiras conexões.", SB.ui.botao("Capturar a primeira nota", () => SB.captura.abrir({})))),
      SB.el("p", { class: "meta", text: "Arraste para mover, use a roda ou os botões para zoom. Setas movem o mapa pelo teclado." })
    );
    desenharLista();
    selecionar(null);
    alternarModo("mapa");
    if (!dados.nodos.length) {
      canvas.remove();
      return;
    }
    // Espera o layout do DOM para medir o canvas.
    requestAnimationFrame(() => {
      ajustarTela();
      desenhar();
    });
    window.addEventListener("resize", desenhar);
  };

  // ---------------------------------------------------------------- Miniatura (Início e projeto)
  const NS = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs, filhos) {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, String(v));
    for (const f of filhos || []) n.append(f);
    return n;
  }

  /** Prévia estática: os nós mais conectados, tocáveis; sem animação. */
  SB.grafo = {
    construir,
    layout,
    miniatura(alvo, opcoes) {
      if (!alvo) return;
      const op = opcoes || {};
      let dados = construir(null);
      if (op.projeto) {
        const ids = new Set(dados.nodos.filter((nd) => nd.nota && nd.nota.projeto === op.projeto).map((nd) => nd.id));
        const vizinhos = new Set(dados.arestas.flatMap(([a, b]) => (ids.has(a) ? [b] : ids.has(b) ? [a] : [])));
        dados = {
          nodos: dados.nodos.filter((nd) => ids.has(nd.id) || vizinhos.has(nd.id)),
          arestas: dados.arestas.filter(([a, b]) => ids.has(a) || ids.has(b))
        };
      }
      const topo = [...dados.nodos].sort((a, b) => b.grau - a.grau).slice(0, 7);
      alvo.replaceChildren();
      if (!topo.length || topo[0].grau === 0) {
        alvo.append(SB.el("p", { class: "meta", text: "Seu grafo nasce das primeiras conexões." }), SB.ui.link("Capturar a primeira nota", "#/captura"));
        return;
      }
      const ids = new Set(topo.map((nd) => nd.id));
      const posicoes = new Map();
      const centro = topo.findIndex((nd) => nd.grau === Math.max(...topo.map((x) => x.grau)));
      const outros = topo.filter((_, i) => i !== centro);
      posicoes.set(topo[centro].id, { x: 100, y: 75 });
      outros.forEach((nd, i) => {
        const a = (2 * Math.PI * i) / Math.max(outros.length, 1) - Math.PI / 2;
        posicoes.set(nd.id, { x: 100 + Math.cos(a) * 62, y: 75 + Math.sin(a) * 52 });
      });
      // O SVG é decorativo: a lista logo abaixo é a alternativa acessível (com links de verdade).
      const svg = svgEl("svg", { viewBox: "0 0 200 150", class: "mini-svg", "aria-hidden": "true", focusable: "false" });
      for (const [a, b] of dados.arestas) {
        if (!ids.has(a) || !ids.has(b)) continue;
        const pa = posicoes.get(a);
        const pb = posicoes.get(b);
        svg.append(svgEl("line", { x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y, class: "mini-aresta" }));
      }
      for (const nd of topo) {
        const p = posicoes.get(nd.id);
        const link = svgEl("a", { href: linkDoNo(nd), tabindex: "-1" }, [
          svgEl("title", {}, [document.createTextNode(nd.rotulo)]),
          svgEl("circle", { cx: p.x, cy: p.y, r: 8 + Math.min(6, nd.grau), class: "mini-no", "data-tipo": nd.tipo })
        ]);
        svg.append(link);
      }
      alvo.append(svg);
      alvo.append(
        SB.el("ul", { class: "mini-lista", "aria-label": "Notas mais conectadas" },
          topo.map((nd) => SB.el("li", null, SB.el("a", { href: linkDoNo(nd), text: nd.rotulo }))))
      );
    }
  };
})();
