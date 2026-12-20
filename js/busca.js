/*
 * Busca global: sem acento, agrupada por tipo, filtros por tipo e projeto.
 * O destaque é calculado sobre o texto ORIGINAL (acentos preservados) e vira nós <mark>.
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;

  const GRUPOS = [
    { chave: "notas", rotulo: "Notas", tipos: ["nota", "link", "pessoa", "ideia"], filtro: "notas" },
    { chave: "projetos", rotulo: "Projetos", filtro: "projetos" },
    { chave: "decisoes", rotulo: "Decisões", tipos: ["decisao"], filtro: "decisoes" },
    { chave: "pendencias", rotulo: "Pendências", tipos: ["pendencia"], filtro: "pendencias" },
    { chave: "diario", rotulo: "Diário", tipos: ["diario"], filtro: "diario" },
    { chave: "capturas", rotulo: "Capturas", tipos: ["captura"], filtro: "capturas" },
    { chave: "memorias", rotulo: "Memórias", filtro: "memorias" }
  ];

  const ROTULO_TIPO = {
    nota: "Nota",
    link: "Link",
    pessoa: "Pessoa",
    captura: "Captura",
    pendencia: "Pendência",
    decisao: "Decisão",
    diario: "Diário"
  };

  /** Mapa de posições: texto normalizado (sem acento, minúsculo) → índice no original. */
  function mapaNormalizado(texto) {
    let norm = "";
    const ini = [];
    const fim = [];
    let pos = 0;
    for (const ch of texto) {
      const k = SB.norm(ch);
      for (let j = 0; j < k.length; j += 1) {
        norm += k[j];
        ini.push(pos);
        fim.push(pos + ch.length);
      }
      pos += ch.length;
    }
    return { norm, ini, fim };
  }

  /** Intervalos [inicio, fim) do texto original que casam com algum termo, fundidos. */
  function intervalos(texto, termos) {
    const { norm, ini, fim } = mapaNormalizado(texto);
    const achados = [];
    for (const termo of termos) {
      if (!termo) continue;
      let p = norm.indexOf(termo);
      while (p >= 0) {
        achados.push([ini[p], fim[p + termo.length - 1]]);
        p = norm.indexOf(termo, p + termo.length);
      }
    }
    achados.sort((a, b) => a[0] - b[0]);
    const fundidos = [];
    for (const [a, b] of achados) {
      const ultimo = fundidos[fundidos.length - 1];
      if (ultimo && a <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], b);
      else fundidos.push([a, b]);
    }
    return fundidos;
  }

  function comDestaque(texto, termos) {
    const trechos = intervalos(texto, termos);
    const saida = [];
    let ultimo = 0;
    for (const [a, b] of trechos) {
      if (a > ultimo) saida.push(texto.slice(ultimo, a));
      saida.push(SB.el("mark", { text: texto.slice(a, b) }));
      ultimo = b;
    }
    if (ultimo < texto.length) saida.push(texto.slice(ultimo));
    return saida;
  }

  /** Trecho de ~140 caracteres ao redor do primeiro achado, com destaque. */
  function trechoDestacado(corpo, termos) {
    const texto = SB.limpar(String(corpo || ""), 5000).replace(/\s+/g, " ").trim();
    const achados = intervalos(texto, termos);
    if (!achados.length) return [SB.trecho(texto, 140)];
    const inicio = Math.max(0, achados[0][0] - 50);
    const fimJanela = Math.min(texto.length, achados[0][1] + 90);
    const miolo = texto.slice(inicio, fimJanela);
    return [inicio > 0 ? "…" : "", ...comDestaque(miolo, termos), fimJanela < texto.length ? "…" : ""];
  }

  function termosDe(consulta) {
    return SB.norm(consulta).split(/\s+/).filter(Boolean);
  }

  /** Resultado agrupado: { grupos: {chave: [item]}, total }. */
  function buscar(consulta, filtros) {
    const termos = termosDe(consulta);
    const grupos = {};
    for (const g of GRUPOS) grupos[g.chave] = [];
    if (!termos.length) return { grupos, total: 0, termos };
    const f = filtros || {};

    const casa = (texto) => {
      const alvo = SB.norm(texto);
      return termos.every((t) => alvo.includes(t));
    };

    for (const n of SB.store.notas()) {
      if (n.arquivada) continue;
      if (f.projeto && n.projeto !== f.projeto) continue;
      const alvo = [n.titulo, n.corpo, n.tags.join(" "), n.porque, SB.store.nomeProjeto(n.projeto)].join(" ");
      if (!casa(alvo)) continue;
      const grupo = GRUPOS.find((g) => g.tipos?.includes(n.tipo)) || GRUPOS[0];
      grupos[grupo.chave].push({ tipo: "nota", nota: n, trecho: n.porque && casa(n.porque) ? n.porque : n.corpo });
    }
    if (!f.projeto) {
      for (const p of SB.store.projetos()) {
        if (casa([p.nome, p.descricao].join(" "))) grupos.projetos.push({ tipo: "projeto", projeto: p });
      }
    }
    for (const m of SB.store.memoriasAtivas()) {
      if (f.projeto && m.projeto !== f.projeto) continue;
      const alvo = [m.afirmacao, m.detalhe, m.tags.join(" "), SB.store.nomeProjeto(m.projeto)].join(" ");
      if (!casa(alvo)) continue;
      grupos.memorias.push({ tipo: "memoria", memoria: m, trecho: m.detalhe || m.afirmacao });
    }

    return { grupos, total: total(grupos), termos };
  }

  function total(grupos) {
    return Object.values(grupos).reduce((soma, lista) => soma + lista.length, 0);
  }

  function rotaDoItem(item) {
    if (item.tipo === "projeto") return `#/projeto/${encodeURIComponent(item.projeto.id)}`;
    if (item.tipo === "memoria") return "#/memoria";
    return `#/nota/${encodeURIComponent(item.nota.id)}`;
  }

  function ajudaRecentes(consulta) {
    const prefs = SB.store.prefs();
    const lista = Array.isArray(prefs.buscasRecentes) ? prefs.buscasRecentes : [];
    const nova = [consulta, ...lista.filter((x) => x !== consulta)].slice(0, 5);
    SB.store.setPrefs({ ...prefs, buscasRecentes: nova });
  }

  function resultadoItem(item, termos) {
    if (item.tipo === "projeto") {
      const p = item.projeto;
      return SB.el(
        "a",
        { class: "resultado", href: rotaDoItem(item) },
        SB.el("span", { class: "meta", text: "Projeto" }),
        SB.el("span", { class: "resultado-titulo" }, comDestaque(p.nome, termos)),
        SB.el("span", { class: "trecho", text: p.descricao })
      );
    }
    if (item.tipo === "memoria") {
      const m = item.memoria;
      return SB.el(
        "a",
        { class: "resultado", href: rotaDoItem(item) },
        SB.el("span", { class: "meta", text: `Memória · ${SB.memoria ? SB.memoria.confiancaTexto(m.confianca) : ""}`.trim() }),
        SB.el("span", { class: "resultado-titulo" }, comDestaque(m.afirmacao, termos)),
        SB.el("span", { class: "trecho" }, trechoDestacado(item.trecho, termos))
      );
    }
    const n = item.nota;
    const meta = [
      ROTULO_TIPO[n.tipo] || "Nota",
      n.projeto ? SB.store.nomeProjeto(n.projeto) : "",
      n.arquivada ? "arquivada" : ""
    ].filter(Boolean);
    return SB.el(
      "a",
      { class: "resultado", href: rotaDoItem(item) },
      SB.el("span", { class: "meta", text: meta.join(" · ") }),
      SB.el("span", { class: "resultado-titulo" }, comDestaque(n.titulo, termos)),
      SB.el("span", { class: "trecho" }, trechoDestacado(item.trecho, termos))
    );
  }

  /** Teclado: ↑ e ↓ movem o foco entre os resultados; Enter abre (link nativo). */
  function navegarPorTeclado(ev) {
    if (ev.key !== "ArrowDown" && ev.key !== "ArrowUp") return;
    const itens = [...document.querySelectorAll("#busca-resultados a.resultado")];
    if (!itens.length) return;
    const atual = itens.indexOf(document.activeElement);
    ev.preventDefault();
    let proximo = atual + (ev.key === "ArrowDown" ? 1 : -1);
    if (atual < 0) proximo = ev.key === "ArrowDown" ? 0 : itens.length - 1;
    proximo = Math.max(0, Math.min(itens.length - 1, proximo));
    itens[proximo].focus();
  }

  function desenharResultados(alvo, consulta, filtros) {
    const termos = termosDe(consulta);
    const r = buscar(consulta, filtros);
    if (filtros.tipo) {
      for (const g of GRUPOS) if (g.filtro !== filtros.tipo) r.grupos[g.chave] = [];
      r.total = total(r.grupos);
    }
    alvo.replaceChildren();
    const status = document.getElementById("busca-status");
    if (status) {
      status.textContent = termos.length
        ? r.total === 1
          ? "1 resultado"
          : `${r.total} resultados`
        : "Digite algo para buscar.";
    }
    if (!termos.length) {
      alvo.append(...atalhosIniciais());
      return;
    }
    if (r.total === 0) {
      alvo.append(
        SB.el(
          "div",
          { class: "vazio" },
          SB.el("p", { text: "Nada com esse termo ainda." }),
          SB.el("button", {
            class: "btn btn-primario",
            type: "button",
            text: "Capturar como ideia",
            onclick: () => SB.captura.abrir({ texto: consulta })
          })
        )
      );
      return;
    }
    for (const g of GRUPOS) {
      const lista = r.grupos[g.chave];
      if (!lista.length) continue;
      alvo.append(
        SB.el(
          "section",
          { class: "grupo-busca", "aria-labelledby": `g-${g.chave}` },
          SB.el("h2", { id: `g-${g.chave}`, class: "h-grupo", text: `${g.rotulo} (${lista.length})` }),
          SB.el("div", { class: "lista" }, lista.slice(0, 50).map((item) => resultadoItem(item, termos)))
        )
      );
    }
  }

  function atalhosIniciais() {
    const prefs = SB.store.prefs();
    const recentes = Array.isArray(prefs.buscasRecentes) ? prefs.buscasRecentes : [];
    return [
      SB.el(
        "div",
        { class: "bloco" },
        SB.el("h2", { class: "h-grupo", text: "Atalhos" }),
        SB.el(
          "ul",
          { class: "atalhos" },
          SB.el("li", null, SB.el("a", { class: "btn", href: "#/grafo", text: "Ir para o grafo" })),
          SB.el("li", null, SB.el("a", { class: "btn", href: "#/pendencias", text: "Pendências de hoje" })),
          SB.el("li", null, SB.el("button", { class: "btn", type: "button", text: "Nova captura", onclick: () => SB.captura.abrir({}) }))
        )
      ),
      recentes.length
        ? SB.el(
            "div",
            { class: "bloco" },
            SB.el("h2", { class: "h-grupo", text: "Buscas recentes" }),
            SB.el(
              "ul",
              { class: "atalhos" },
              recentes.map((r) =>
                SB.el("li", null, SB.el("a", { class: "btn", href: `#/busca?q=${encodeURIComponent(r)}`, text: r }))
              )
            )
          )
        : null
    ];
  }

  SB.views = SB.views || {};
  SB.views.busca = function viewBusca(main, params) {
    const q0 = (params.query?.q) || "";
    const tipo0 = (params.query?.tipo) || "";
    const projeto0 = (params.query?.projeto) || "";
    const estado = { tipo: tipo0, projeto: projeto0 };

    const campo = SB.el("input", {
      id: "q",
      type: "search",
      value: q0,
      autocomplete: "off",
      placeholder: "Título, texto, tag ou projeto",
      "aria-describedby": "busca-status"
    });
    const resultados = SB.el("div", { id: "busca-resultados", class: "resultados", onkeydown: navegarPorTeclado });
    const status = SB.el("p", { id: "busca-status", class: "meta", role: "status" });

    const chips = [
      ["", "Tudo"],
      ["notas", "Notas"],
      ["projetos", "Projetos"],
      ["decisoes", "Decisões"],
      ["pendencias", "Pendências"],
      ["diario", "Diário"],
      ["capturas", "Capturas"],
      ["memorias", "Memórias"]
    ];
    const botoesChip = chips.map(([valor, rotulo]) => {
      const b = SB.el("button", { type: "button", class: "chip", text: rotulo, "aria-pressed": String(estado.tipo === valor) });
      b.addEventListener("click", () => {
        estado.tipo = valor;
        for (const outro of botoesChip) outro.setAttribute("aria-pressed", String(outro === b));
        atualizar();
      });
      b.dataset.valor = valor;
      return b;
    });

    const seletorProjeto = SB.el(
      "select",
      { id: "busca-projeto", "aria-label": "Filtrar por projeto" },
      SB.el("option", { value: "", text: "Todos os projetos" }),
      SB.store.projetos().map((p) => SB.el("option", { value: p.id, text: p.nome, selected: p.id === projeto0 }))
    );
    seletorProjeto.addEventListener("change", () => {
      estado.projeto = seletorProjeto.value;
      atualizar();
    });

    let tempo = null;
    const atualizar = () => {
      if (tempo) clearTimeout(tempo);
      tempo = setTimeout(() => {
        desenharResultados(resultados, campo.value, { projeto: estado.projeto, tipo: estado.tipo });
      }, 120);
    };

    campo.addEventListener("input", atualizar);
    campo.addEventListener("change", () => {
      if (campo.value.trim()) ajudaRecentes(campo.value.trim());
    });
    const form = SB.el(
      "form",
      {
        role: "search",
        class: "busca-form",
        onsubmit: (ev) => {
          ev.preventDefault();
          const q = campo.value.trim();
          const partes = [`q=${encodeURIComponent(q)}`];
          if (estado.tipo) partes.push(`tipo=${encodeURIComponent(estado.tipo)}`);
          if (estado.projeto) partes.push(`projeto=${encodeURIComponent(estado.projeto)}`);
          if (q) ajudaRecentes(q);
          window.location.hash = `#/busca?${partes.join("&")}`;
        }
      },
      SB.el("label", { for: "q", class: "rotulo", text: "Buscar no segundo cérebro" }),
      SB.el("div", { class: "linha-busca" }, campo, SB.el("button", { type: "submit", class: "btn btn-primario", text: "Buscar" }))
    );

    main.append(
      SB.el("h1", { text: "Buscar" }),
      form,
      SB.el("div", { class: "filtros", role: "group", "aria-label": "Filtrar por tipo" }, botoesChip),
      SB.el("div", { class: "filtros" }, seletorProjeto),
      status,
      resultados
    );
    desenharResultados(resultados, q0, { projeto: projeto0, tipo: tipo0 });
    if (!q0) campo.focus();
  };

  SB.busca = { buscar, comDestaque, intervalos, ROTULO_TIPO, GRUPOS };
})();
