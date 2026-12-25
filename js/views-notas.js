/*
 * Telas de conteúdo: notas (lista, detalhe, editor), pendências, decisões, diário, inbox e configurações.
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;
  SB.views = SB.views || {};

  const { el, ui } = { el: SB.el, ui: SB.ui };

  const rota = (caminho, query) => {
    const partes = Object.entries(query || {})
      .filter(([, v]) => v !== "" && v !== undefined && v !== null)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
    return `#${caminho}${partes.length ? `?${partes.join("&")}` : ""}`;
  };

  const opcoes = (lista, selecionado, vazio) => {
    const itens = [];
    if (vazio !== undefined) itens.push(el("option", { value: "", text: vazio }));
    for (const item of lista) {
      itens.push(el("option", { value: item.valor, text: item.rotulo, selected: item.valor === selecionado }));
    }
    return itens;
  };

  const opcoesProjeto = (atual) => opcoes(
    SB.store.projetos().map((p) => ({ valor: p.id, rotulo: p.nome })),
    atual || "",
    "Sem projeto"
  );

  const resolverWiki = (titulo) => {
    const alvo = SB.store.porTitulo(titulo);
    return alvo ? alvo.id : null;
  };

  // ---------------------------------------------------------------- Notas (lista)
  SB.views.notas = function viewNotas(main, params) {
    const q = params.query || {};
    const filtro = {
      tipo: q.tipo || "",
      projeto: q.projeto || "",
      tag: q.tag || "",
      arquivadas: q.arquivadas === "1"
    };
    const notas = SB.store
      .notas()
      .filter((n) => (filtro.arquivadas ? true : !n.arquivada))
      .filter((n) => !filtro.tipo || n.tipo === filtro.tipo)
      .filter((n) => !filtro.projeto || n.projeto === filtro.projeto)
      .filter((n) => !filtro.tag || n.tags.includes(filtro.tag))
      .sort((a, b) => b.atualizadaEm.localeCompare(a.atualizadaEm));

    const aplicar = (mudancas) => {
      window.location.hash = rota("/notas", { ...filtro, arquivadas: filtro.arquivadas ? "1" : "", ...mudancas });
    };

    const selTipo = el(
      "select",
      {
        id: "f-tipo",
        onchange: (ev) => aplicar({ tipo: ev.target.value })
      },
      el("option", { value: "", text: "Todos os tipos" }),
      SB.store.tipos
        .filter((t) => t !== "diario")
        .map((t) => el("option", { value: t, text: ui.rotuloTipo(t), selected: t === filtro.tipo }))
    );
    const selProjeto = el("select", { id: "f-projeto", onchange: (ev) => aplicar({ projeto: ev.target.value }) }, opcoesProjeto(filtro.projeto));
    const campoTag = el("input", {
      id: "f-tag",
      type: "search",
      value: filtro.tag,
      placeholder: "Tag exata",
      onchange: (ev) => aplicar({ tag: ev.target.value.trim() })
    });
    const arquivadas = el("input", {
      id: "f-arq",
      type: "checkbox",
      checked: filtro.arquivadas,
      onchange: (ev) => aplicar({ arquivadas: ev.target.checked ? "1" : "" })
    });

    SB.ui.montar(
      main,
      el(
        "header",
        { class: "cabeca-tela" },
        el("h1", { text: "Notas" }),
        el("div", { class: "acoes" }, ui.link("Nova nota", "#/nota/novo", "btn-primario"))
      ),
      el(
        "div",
        { class: "filtros-grade" },
        ui.campo("Tipo", selTipo, "f-tipo"),
        ui.campo("Projeto", selProjeto, "f-projeto"),
        ui.campo("Tag", campoTag, "f-tag"),
        el("div", { class: "campo" }, el("label", { class: "rotulo-inline" }, arquivadas, " Mostrar arquivadas"))
      ),
      notas.length
        ? el("ul", { class: "lista-cards" }, notas.map((n) => ui.cartaoNota(n)))
        : ui.vazio("Nenhuma nota com esse filtro.", ui.botao("Limpar filtros", () => { window.location.hash = "#/notas"; }))
    );
  };

  // ---------------------------------------------------------------- Nota (detalhe e editor)
  SB.views.nota = function viewNota(main, params) {
    const id = params.id;
    const editar = (params.query && params.query.editar === "1") || id === "novo";
    if (id === "novo") return editor(main, null, params.query || {});
    const n = SB.store.nota(id);
    if (!n) {
      SB.ui.montar(main, el("h1", { text: "Nota não encontrada" }), ui.vazio("Ela pode ter sido apagada.", ui.link("Voltar às notas", "#/notas")));
      return undefined;
    }
    return editar ? editor(main, n, {}) : detalhe(main, n);
  };

  function detalhe(main, n) {
    const conex = SB.store.conexoes(n);
    const ligadas = (ids) => ids.map((x) => SB.store.nota(x)).filter(Boolean);
    const saida = ligadas(conex.saida);
    const entrada = ligadas(conex.entrada);

    const sub = n.substitui ? SB.store.nota(n.substitui) : null;
    const substituta = n.substituidaPor ? SB.store.nota(n.substituidaPor) : null;

    const acoes = [
      ui.link("Editar", `#/nota/${encodeURIComponent(n.id)}?editar=1`, "btn-primario"),
      ui.botao(n.fixada ? "Desafixar" : "Fixar", () => SB.acoes.fixar(n.id)),
      ui.botao(n.arquivada ? "Desarquivar" : "Arquivar", () => SB.acoes.arquivar(n.id, !n.arquivada)),
      n.tipo !== "pendencia" ? ui.botao("Virar pendência", () => SB.acoes.virar(n.id, "pendencia")) : null,
      n.tipo !== "decisao" ? ui.botao("Virar decisão", () => SB.acoes.virar(n.id, "decisao")) : null,
      ui.botao("Excluir", () => SB.acoes.excluirNota(n.id), "perigo")
    ];

    SB.ui.montar(
      main,
      el(
        "header",
        { class: "cabeca-tela" },
        el("p", { class: "meta" }, el("a", { href: "#/notas", text: "‹ Notas" })),
        el("p", { class: "meta" }, ui.rotuloTipo(n.tipo), n.projeto ? ` · ${SB.store.nomeProjeto(n.projeto)}` : "", ` · ${SB.tempoRelativo(n.atualizadaEm)}`),
        el("h1", { text: n.titulo })
      ),
      n.tipo === "pendencia"
        ? el(
            "p",
            { class: "meta" },
            n.status === "feita" ? "Concluída" : "Em aberto",
            n.prazo ? ` · prazo ${SB.fmtDia(n.prazo)}` : "",
            n.horizonte ? ` · ${{ hoje: "hoje", semana: "esta semana", depois: "depois" }[n.horizonte]}` : ""
          )
        : null,
      n.tipo === "decisao" && n.porque ? el("blockquote", { class: "porque" }, el("strong", { text: "Por quê: " }), n.porque) : null,
      n.tipo === "decisao" && n.data ? el("p", { class: "meta mono", text: `Decidido em ${SB.fmtDia(n.data)}` }) : null,
      sub ? el("p", { class: "meta" }, "Substitui: ", el("a", { href: `#/nota/${encodeURIComponent(sub.id)}`, text: sub.titulo })) : null,
      substituta ? el("p", { class: "meta" }, "Substituída por → ", el("a", { href: `#/nota/${encodeURIComponent(substituta.id)}`, text: substituta.titulo })) : null,
      n.tipo === "pendencia"
        ? el("div", { class: "acoes" }, ui.botao(n.status === "feita" ? "Reabrir" : "Marcar como feita", () => SB.acoes.alternarPendencia(n.id), "btn-primario"))
        : null,
      el("div", { class: "acoes" }, acoes),
      n.corpo
        ? el("article", { class: "corpo-md", "aria-label": "Texto da nota" }, SB.md.render(n.corpo, { resolverWiki }))
        : el("p", { class: "meta", text: "Esta nota ainda não tem texto." }),
      n.tags.length
        ? el("ul", { class: "tags", "aria-label": "Tags" }, n.tags.map((t) => el("li", null, el("a", { class: "chip", href: rota("/notas", { tag: t }), text: `#${t}` }))))
        : null,
      el(
        "section",
        { class: "bloco", "aria-labelledby": "rel-titulo" },
        el("h2", { id: "rel-titulo", class: "h-grupo", text: "Relacionados" }),
        saida.length || entrada.length
          ? el(
              "div",
              { class: "relacionados" },
              saida.length ? el("p", { class: "meta", text: "Esta nota liga a:" }) : null,
              saida.length ? el("ul", { class: "lista-simples" }, saida.map((x) => el("li", null, el("a", { href: `#/nota/${encodeURIComponent(x.id)}`, text: x.titulo })))) : null,
              entrada.length ? el("p", { class: "meta", text: "Ligada por:" }) : null,
              entrada.length ? el("ul", { class: "lista-simples" }, entrada.map((x) => el("li", null, el("a", { href: `#/nota/${encodeURIComponent(x.id)}`, text: x.titulo })))) : null
            )
          : el("p", { class: "meta", text: "Sem conexões ainda. Use [[Título da outra nota]] no texto para ligar." })
      )
    );
  }

  function editor(main, n, query) {
    const base = n || { titulo: "", tipo: query.tipo || "nota", projeto: query.projeto || "", tags: [], corpo: "", porque: "", links: [], prazo: "", horizonte: "", status: "aberta", substitui: "" };
    const ehNova = !n;
    const idAtual = n ? n.id : null;
    const ligacoes = [...base.links];

    const campoTitulo = el("input", { id: "e-titulo", type: "text", required: true, maxlength: "300", value: base.titulo });
    const selTipo = el(
      "select",
      { id: "e-tipo" },
      ["nota", "link", "pessoa", "pendencia", "decisao", "captura"].map((t) => el("option", { value: t, text: ui.rotuloTipo(t), selected: t === base.tipo }))
    );
    const selProjeto = el("select", { id: "e-projeto" }, opcoesProjeto(base.projeto));
    const campoTags = el("input", { id: "e-tags", type: "text", value: base.tags.join(", "), placeholder: "separe por vírgula" });
    const campoPorque = el("textarea", { id: "e-porque", rows: "3", maxlength: "1000", text: base.porque || "" });
    const campoPrazo = el("input", { id: "e-prazo", type: "date", value: base.prazo || "" });
    const selHorizonte = el(
      "select",
      { id: "e-horizonte" },
      [["", "Sem janela"], ["hoje", "Hoje"], ["semana", "Esta semana"], ["depois", "Depois"]].map(([v, r]) => el("option", { value: v, text: r, selected: v === (base.horizonte || "") }))
    );
    const selStatus = el(
      "select",
      { id: "e-status" },
      [["aberta", "Em aberto"], ["feita", "Concluída"]].map(([v, r]) => el("option", { value: v, text: r, selected: v === base.status }))
    );
    const outrasDecisoes = SB.store.decisoes().filter((d) => d.id !== idAtual);
    const selSubstitui = el(
      "select",
      { id: "e-substitui" },
      opcoes(outrasDecisoes.map((d) => ({ valor: d.id, rotulo: d.titulo })), base.substitui || "", "Não substitui nenhuma")
    );
    const campoCorpo = el("textarea", { id: "e-corpo", rows: "10", maxlength: "200000", text: base.corpo || "", "aria-describedby": "e-corpo-ajuda" });

    // Relacionados: lista de ids com botão de remover.
    const listaLigacoes = el("ul", { id: "e-ligacoes", class: "lista-simples" });
    const desenharLigacoes = () => {
      listaLigacoes.replaceChildren();
      for (const id of ligacoes) {
        const alvo = SB.store.nota(id);
        if (!alvo) continue;
        listaLigacoes.append(
          el("li", null,
            el("span", { text: alvo.titulo }), " ",
            el("button", {
              type: "button", class: "btn btn-mini", text: "Remover",
              "aria-label": `Remover relação com ${alvo.titulo}`,
              onclick: () => {
                ligacoes.splice(ligacoes.indexOf(id), 1);
                desenharLigacoes();
              }
            }))
        );
      }
      if (!listaLigacoes.childElementCount) listaLigacoes.append(el("li", { class: "meta", text: "Nenhuma ligação ainda." }));
    };
    const selLigar = el(
      "select",
      { id: "e-ligar", "aria-label": "Ligar a outra nota" },
      el("option", { value: "", text: "Escolher nota…" }),
      SB.store.notas()
        .filter((x) => x.id !== idAtual && !ligacoes.includes(x.id) && !x.arquivada)
        .sort((a, b) => a.titulo.localeCompare(b.titulo))
        .slice(0, 300)
        .map((x) => el("option", { value: x.id, text: x.titulo }))
    );
    selLigar.addEventListener("change", () => {
      if (selLigar.value && !ligacoes.includes(selLigar.value)) ligacoes.push(selLigar.value);
      selLigar.value = "";
      desenharLigacoes();
    });
    desenharLigacoes();

    const grupoPendencia = el(
      "fieldset",
      { class: "grupo-campos", id: "e-grupo-pend" },
      el("legend", { text: "Pendência" }),
      ui.campo("Prazo", campoPrazo, "e-prazo"),
      ui.campo("Quando (sem data)", selHorizonte, "e-horizonte"),
      ui.campo("Situação", selStatus, "e-status")
    );
    const grupoDecisao = el(
      "fieldset",
      { class: "grupo-campos", id: "e-grupo-dec" },
      el("legend", { text: "Decisão" }),
      ui.campo("Por quê", campoPorque, "e-porque"),
      ui.campo("Esta decisão substitui", selSubstitui, "e-substitui")
    );

    const atualizarGrupos = () => {
      const t = selTipo.value;
      grupoPendencia.hidden = t !== "pendencia";
      grupoDecisao.hidden = t !== "decisao";
    };
    selTipo.addEventListener("change", atualizarGrupos);

    const form = el(
      "form",
      {
        class: "form-nota",
        onsubmit: (ev) => {
          ev.preventDefault();
          if (!campoTitulo.value.trim()) {
            campoTitulo.focus();
            return;
          }
          const tipo = selTipo.value;
          const tags = campoTags.value.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 30);
          const mudancas = {
            titulo: campoTitulo.value,
            tipo,
            projeto: selProjeto.value,
            tags,
            corpo: campoCorpo.value,
            links: ligacoes,
            processada: tipo !== "captura" ? true : base.processada === true,
            prazo: tipo === "pendencia" ? campoPrazo.value : "",
            horizonte: tipo === "pendencia" ? selHorizonte.value : "",
            status: tipo === "pendencia" ? selStatus.value : "aberta",
            porque: tipo === "decisao" ? campoPorque.value : "",
            substitui: tipo === "decisao" ? selSubstitui.value : ""
          };
          if (tipo === "decisao") mudancas.data = base.data || SB.hoje();
          let salva;
          if (ehNova) {
            salva = SB.store.criar(mudancas);
          } else {
            salva = SB.store.atualizar(idAtual, mudancas);
          }
          // Decisão que substitui outra: marca a antiga como substituída, sem reescrever o passado.
          if (salva && tipo === "decisao" && selSubstitui.value) {
            SB.store.atualizar(selSubstitui.value, { substituidaPor: salva.id });
          }
          SB.app.aviso("Guardado ✓");
          window.location.hash = `#/nota/${encodeURIComponent(salva.id)}`;
        }
      },
      ui.campo("Título", campoTitulo, "e-titulo"),
      ui.campo("Tipo", selTipo, "e-tipo"),
      ui.campo("Projeto", selProjeto, "e-projeto"),
      grupoPendencia,
      grupoDecisao,
      ui.campo("Texto", campoCorpo, "e-corpo"),
      el("p", { id: "e-corpo-ajuda", class: "meta", text: "Use [[Título de outra nota]] para ligar. Markdown leve: # títulos, **negrito**, *itálico*, - listas, [texto](https://…) links." }),
      ui.campo("Tags", campoTags, "e-tags"),
      el("fieldset", { class: "grupo-campos" }, el("legend", { text: "Relacionados" }), listaLigacoes, ui.campo("Ligar a", selLigar, "e-ligar")),
      el(
        "div",
        { class: "acoes" },
        el("button", { type: "submit", class: "btn btn-primario", text: "Guardar" }),
        ui.link("Cancelar", n ? `#/nota/${encodeURIComponent(n.id)}` : "#/notas")
      )
    );

    SB.ui.montar(main, el("header", { class: "cabeca-tela" }, el("h1", { text: ehNova ? "Nova nota" : "Editar nota" })), form);
    atualizarGrupos();
    campoTitulo.focus();
  }

  // ---------------------------------------------------------------- Ações da nota (botões)
  SB.acoes = {
    alternarPendencia(id) {
      const n = SB.store.nota(id);
      if (!n) return;
      const anterior = n.status;
      const novo = anterior === "feita" ? "aberta" : "feita";
      SB.store.atualizar(id, { status: novo, processada: true });
      SB.app.aviso(novo === "feita" ? "Pendência concluída." : "Pendência reaberta.", {
        acao: "Desfazer",
        fn: () => SB.store.atualizar(id, { status: anterior })
      });
      SB.app.render();
    },

    fixar(id) {
      const n = SB.store.nota(id);
      if (n) SB.store.atualizar(id, { fixada: !n.fixada });
      SB.app.render();
    },

    arquivar(id, flag) {
      SB.store.atualizar(id, { arquivada: flag });
      SB.app.aviso(flag ? "Arquivada. Nada se apaga: ela fica no arquivo." : "Desarquivada.", {
        acao: "Desfazer",
        fn: () => SB.store.atualizar(id, { arquivada: !flag })
      });
      SB.app.render();
    },

    virar(id, tipo) {
      SB.store.atualizar(id, { tipo, processada: true, status: tipo === "pendencia" ? "aberta" : undefined });
      window.location.hash = `#/nota/${encodeURIComponent(id)}?editar=1`;
    },

    excluirNota(id) {
      const n = SB.store.nota(id);
      if (!n) return;
      if (!window.confirm(`Excluir "${n.titulo}"? Você pode desfazer por alguns segundos.`)) return;
      const removido = SB.store.remover(id);
      window.location.hash = "#/notas";
      SB.app.aviso("Nota excluída.", {
        acao: "Desfazer",
        fn: () => SB.store.restaurar(removido)
      });
    },

    /** Descarta uma captura da inbox (passa por excluirNota, com desfazer). */
    apagarCaptura(id) {
      const removido = SB.store.remover(id);
      if (!removido) return;
      SB.app.aviso("Captura apagada.", { acao: "Desfazer", fn: () => SB.store.restaurar(removido) });
      SB.app.render();
    }
  };

  // ---------------------------------------------------------------- Pendências
  function proximaSexta() {
    const hoje = new Date();
    const delta = (5 - hoje.getDay() + 7) % 7;
    return SB.somarDias(null, delta);
  }

  SB.views.pendencias = function viewPendencias(main) {
    const hoje = SB.hoje();
    const abertas = SB.store.pendencias().filter((p) => p.status !== "feita");
    const concluidas = SB.store.pendencias().filter((p) => p.status === "feita").sort((a, b) => b.atualizadaEm.localeCompare(a.atualizadaEm));
    const limiteSemana = SB.somarDias(hoje, 7);
    const ordenar = (lista) => lista.sort((a, b) => (a.prazo || "9999").localeCompare(b.prazo || "9999"));

    const grupos = {
      hoje: ordenar(abertas.filter((p) => p.horizonte === "hoje" || (p.prazo && p.prazo <= hoje))),
      semana: ordenar(abertas.filter((p) => !(p.prazo && p.prazo <= hoje) && p.horizonte !== "hoje" && ((p.prazo && p.prazo <= limiteSemana) || p.horizonte === "semana"))),
      depois: ordenar(abertas.filter((p) => p.horizonte === "depois" || (p.prazo && p.prazo > limiteSemana))),
      semData: ordenar(abertas.filter((p) => !p.prazo && !p.horizonte))
    };
    const dentro = new Set([...grupos.hoje, ...grupos.semana, ...grupos.depois, ...grupos.semData].map((p) => p.id));
    for (const p of abertas) if (!dentro.has(p.id)) grupos.semData.push(p);

    const titulo = { hoje: "Hoje", semana: "Esta semana", depois: "Depois", semData: "Sem data" };
    const vazios = { hoje: "Nada pendente para hoje.", semana: "Nada para esta semana.", depois: "Nada para depois.", semData: "Tudo tem data." };

    const campoTitulo = el("input", { id: "p-titulo", type: "text", required: true, maxlength: "300", placeholder: "O que precisa ser feito?" });
    const selProjeto = el("select", { id: "p-projeto", "aria-label": "Projeto" }, opcoesProjeto(""));
    const campoData = el("input", { id: "p-data", type: "date", "aria-label": "Outra data (opcional)" });
    const radios = [
      ["hoje", "Hoje", hoje],
      ["amanha", "Amanhã", SB.somarDias(hoje, 1)],
      ["sexta", "Sexta", proximaSexta()],
      ["semana", "Semana que vem", SB.somarDias(hoje, 7)],
      ["sem", "Sem data", ""]
    ];
    const grupoRadio = el(
      "fieldset",
      { class: "chips-radio" },
      el("legend", { class: "rotulo", text: "Prazo" }),
      radios.map(([valor, rotulo, dia], i) =>
        el("label", { class: "chip" },
          el("input", { type: "radio", name: "p-prazo", value: dia, checked: i === 0, "data-quando": valor }),
          " ", rotulo)
      )
    );

    const form = el(
      "form",
      {
        class: "form-rapido",
        onsubmit: (ev) => {
          ev.preventDefault();
          const titulo2 = campoTitulo.value.trim();
          if (!titulo2) {
            campoTitulo.focus();
            return;
          }
          const marcado = grupoRadio.querySelector("input:checked");
          const prazo = campoData.value || (marcado?.value) || "";
          SB.store.criar({
            tipo: "pendencia",
            titulo: titulo2,
            corpo: "",
            projeto: selProjeto.value,
            prazo,
            horizonte: prazo ? "" : "depois",
            status: "aberta",
            processada: true
          });
          SB.app.aviso("Pendência criada.");
          window.location.hash = "#/pendencias";
          SB.app.render();
        }
      },
      ui.campo("Pendência", campoTitulo, "p-titulo"),
      el("div", { class: "linha-campos" }, ui.campo("Projeto", selProjeto, "p-projeto"), ui.campo("Outra data", campoData, "p-data")),
      grupoRadio,
      el("button", { type: "submit", class: "btn btn-primario", text: "Adicionar" })
    );

    const secaoGrupo = (chave) =>
      ui.secao(
        `pg-${chave}`,
        titulo[chave],
        grupos[chave].length
          ? el("ul", { class: "lista-pend" }, grupos[chave].map((p) => ui.linhaPendencia(p)))
          : el("p", { class: "meta", text: vazios[chave] })
      );

    SB.ui.montar(
      main,
      el("header", { class: "cabeca-tela" }, el("h1", { text: "Pendências" }), el("p", { class: "meta", text: `${abertas.length} em aberto` })),
      el("details", { class: "bloco" }, el("summary", { text: "Nova pendência" }), form),
      secaoGrupo("hoje"),
      secaoGrupo("semana"),
      secaoGrupo("depois"),
      secaoGrupo("semData"),
      el(
        "details",
        { class: "bloco" },
        el("summary", { text: `Concluídas (${concluidas.length})` }),
        concluidas.length ? el("ul", { class: "lista-pend" }, concluidas.slice(0, 50).map((p) => ui.linhaPendencia(p))) : el("p", { class: "meta", text: "Nenhuma concluída ainda." })
      )
    );
  };

  // ---------------------------------------------------------------- Decisões
  SB.views.decisoes = function viewDecisoes(main, params) {
    const q = params.query || {};
    const termo = SB.norm(q.q || "");
    const projeto = q.projeto || "";
    const lista = SB.store
      .notas()
      .filter((n) => n.tipo === "decisao" && !n.arquivada)
      .filter((n) => !projeto || n.projeto === projeto)
      .filter((n) => !termo || SB.norm([n.titulo, n.porque].join(" ")).includes(termo))
      .sort((a, b) => (b.data || b.criadaEm.slice(0, 10)).localeCompare(a.data || a.criadaEm.slice(0, 10)));

    const campoBusca = el("input", { id: "d-busca", type: "search", value: q.q || "", placeholder: "Buscar em decisões" });
    const selProjeto = el("select", { id: "d-projeto", "aria-label": "Filtrar por projeto", onchange: (ev) => aplicar({ projeto: ev.target.value }) }, opcoesProjeto(projeto));
    const aplicar = (mudancas) => {
      window.location.hash = rota("/decisoes", { q: campoBusca.value, projeto, ...mudancas });
    };
    campoBusca.addEventListener("change", () => aplicar({}));

    const form = el(
      "form",
      {
        class: "form-rapido",
        onsubmit: (ev) => {
          ev.preventDefault();
          const t = document.getElementById("dec-titulo").value.trim();
          if (!t) {
            document.getElementById("dec-titulo").focus();
            return;
          }
          const substitui = document.getElementById("dec-substitui").value;
          const nova = SB.store.criar({
            tipo: "decisao",
            titulo: t,
            porque: document.getElementById("dec-porque").value,
            corpo: "",
            projeto: document.getElementById("dec-projeto").value,
            data: SB.hoje(),
            substitui,
            processada: true
          });
          if (substitui) SB.store.atualizar(substitui, { substituidaPor: nova.id });
          SB.app.aviso("Decisão registrada.");
          SB.app.render();
        }
      },
      ui.campo("Decisão", el("input", { id: "dec-titulo", type: "text", required: true, maxlength: "300", placeholder: "O que foi decidido?" }), "dec-titulo"),
      ui.campo("Por quê", el("textarea", { id: "dec-porque", rows: "2", maxlength: "1000" }), "dec-porque"),
      el("div", { class: "linha-campos" },
        ui.campo("Projeto", el("select", { id: "dec-projeto" }, opcoesProjeto("")), "dec-projeto"),
        ui.campo("Substitui", el("select", { id: "dec-substitui" }, opcoes(
          SB.store.decisoes().map((d) => ({ valor: d.id, rotulo: d.titulo })), "", "Não substitui nenhuma")), "dec-substitui")),
      el("button", { type: "submit", class: "btn btn-primario", text: "Registrar decisão" })
    );

    SB.ui.montar(
      main,
      el("header", { class: "cabeca-tela" }, el("h1", { text: "Decisões" }), el("p", { class: "meta", text: "O porquê fica registrado para não reabrir à toa." })),
      el("div", { class: "filtros-grade" }, ui.campo("Buscar", campoBusca, "d-busca"), ui.campo("Projeto", selProjeto, "d-projeto")),
      el("details", { class: "bloco" }, el("summary", { text: "Registrar decisão" }), form),
      lista.length
        ? el("ul", { class: "lista-cards" }, lista.map((d) => ui.cartaoDecisao(d)))
        : ui.vazio("Nenhuma decisão registrada ainda.", null)
    );
    // Substituídas continuam visíveis, com o selo de substituição.
  };

  // ---------------------------------------------------------------- Diário
  function notaDoDia(dia) {
    return SB.store.notas().find((n) => n.tipo === "diario" && n.data === dia) || null;
  }

  SB.views.diario = function viewDiario(main, params) {
    const hoje = SB.hoje();
    const q = params.query || {};
    const diaFoco = q.dia && /^\d{4}-\d{2}-\d{2}$/.test(q.dia) ? q.dia : null;

    const dias = new Set([hoje]);
    for (const n of SB.store.notas()) {
      if (n.tipo === "diario" && n.data) dias.add(n.data);
      if (n.tipo === "captura" || n.tipo === "link") dias.add(SB.diaDe(n.criadaEm));
      if (n.tipo === "pendencia" && n.status === "feita") dias.add(SB.diaDe(n.atualizadaEm));
      if (n.tipo === "decisao" && n.data) dias.add(n.data);
    }
    if (diaFoco) dias.add(diaFoco);
    const ordem = [...dias].sort((a, b) => b.localeCompare(a)).slice(0, 40);

    const seletorDia = el("input", {
      id: "dia-ir",
      type: "date",
      "aria-label": "Ir para um dia",
      onchange: (ev) => {
        if (ev.target.value) window.location.hash = rota("/diario", { dia: ev.target.value });
      }
    });

    const blocoDia = (dia) => {
      const rotuloDia = dia === hoje ? "Hoje" : dia === SB.somarDias(hoje, -1) ? "Ontem" : SB.fmtDia(dia);
      const diario = notaDoDia(dia);
      const capturas = SB.store.notas().filter((n) => (n.tipo === "captura" || n.tipo === "link") && SB.diaDe(n.criadaEm) === dia);
      const feitas = SB.store.pendencias().filter((p) => p.status === "feita" && SB.diaDe(p.atualizadaEm) === dia);
      const decididas = SB.store.decisoes().filter((d) => d.data === dia);

      const resumo = el("textarea", {
        id: `resumo-${dia}`,
        rows: "3",
        maxlength: "5000",
        "aria-label": `Resumo de ${rotuloDia}`,
        placeholder: "Este dia ainda não tem resumo.",
        text: diario ? diario.corpo : ""
      });
      resumo.addEventListener("change", () => {
        const texto = resumo.value.trim();
        if (diario) SB.store.atualizar(diario.id, { corpo: texto });
        else if (texto) SB.store.criar({ tipo: "diario", titulo: `Diário ${SB.fmtDia(dia)}`, data: dia, corpo: texto, processada: true, tags: ["diario"] });
        SB.app.aviso("Resumo guardado.");
      });

      return el(
        "section",
        { class: "dia", "aria-labelledby": `dia-${dia}` },
        el("h2", { id: `dia-${dia}`, class: "h-grupo" }, el("time", { datetime: dia, text: rotuloDia })),
        el("label", { class: "rotulo", for: `resumo-${dia}`, text: "Resumo do dia" }),
        resumo,
        dia === hoje ? el("div", { class: "acoes" }, ui.botao("Fechar o dia", () => fecharDia(), "btn-primario")) : null,
        capturas.length
          ? el("ul", { class: "linha-tempo" }, capturas.map((c) => el("li", null, el("span", { class: "mono meta", text: SB.fmtHora(c.criadaEm) }), " ", el("a", { href: `#/nota/${encodeURIComponent(c.id)}`, text: c.titulo }))))
          : null,
        feitas.length ? el("ul", { class: "linha-tempo" }, feitas.map((p) => el("li", { class: "riscado" }, el("a", { href: `#/nota/${encodeURIComponent(p.id)}`, text: `✓ ${p.titulo}` })))) : null,
        decididas.length ? el("ul", { class: "linha-tempo" }, decididas.map((d) => el("li", null, el("span", { class: "selo", text: "DECISÃO" }), " ", el("a", { href: `#/nota/${encodeURIComponent(d.id)}`, text: d.titulo })))) : null
      );
    };

    SB.ui.montar(
      main,
      el("header", { class: "cabeca-tela" }, el("h1", { text: "Diário" }), el("p", { class: "meta", text: "Um dia por vez. Opcional, nunca bloqueante." })),
      el("div", { class: "filtros-grade" }, ui.campo("Ir para o dia", seletorDia, "dia-ir")),
      ordem.map(blocoDia)
    );
    if (diaFoco) {
      const alvo = document.getElementById(`dia-${diaFoco}`);
      if (alvo) alvo.scrollIntoView({ block: "start" });
    }
  };

  /** Fechar o dia: resumo + primeiro passo de amanhã. Guardar é opcional. */
  function fecharDia() {
    const hoje = SB.hoje();
    const amanha = SB.somarDias(hoje, 1);
    const oQue = el("textarea", { id: "fd-ficou", rows: "3", maxlength: "2000" });
    const passo = el("input", { id: "fd-passo", type: "text", maxlength: "300" });
    SB.app.modal({
      titulo: "Fechar o dia",
      corpo: [
        ui.campo("O que ficou?", oQue, "fd-ficou"),
        ui.campo("Amanhã, primeiro passo:", passo, "fd-passo")
      ],
      textoSalvar: "Guardar",
      aoSalvar: () => {
        const texto = oQue.value.trim();
        const diario = notaDoDia(hoje);
        if (diario) SB.store.atualizar(diario.id, { corpo: texto || diario.corpo });
        else SB.store.criar({ tipo: "diario", titulo: `Diário ${SB.fmtDia(hoje)}`, data: hoje, corpo: texto, processada: true, tags: ["diario"] });
        const pass = passo.value.trim();
        if (pass) {
          SB.store.criar({ tipo: "pendencia", titulo: pass, corpo: "", projeto: "", prazo: amanha, horizonte: "", status: "aberta", processada: true, tags: [] });
        }
        SB.app.aviso("Dia fechado. Até amanhã.");
        window.location.hash = "#/diario";
        SB.app.render();
      }
    });
  }

  // ---------------------------------------------------------------- Inbox
  SB.views.captura = function viewCaptura(main) {
    const itens = SB.store.inbox().sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));
    const paradas = itens.filter((n) => SB.diasEntre(SB.diaDe(n.criadaEm), SB.hoje()) > 7).length;

    const cartao = (n) =>
      el(
        "li",
        { class: "cartao captura" },
        el("div", { class: "cartao-link" },
          el("span", { class: "meta", text: `${ui.rotuloTipo(n.tipo)} · ${SB.tempoRelativo(n.criadaEm)}${n.projeto ? ` · ${SB.store.nomeProjeto(n.projeto)}` : ""}` }),
          el("a", { class: "cartao-titulo", href: `#/nota/${encodeURIComponent(n.id)}`, text: n.titulo }),
          n.corpo && n.corpo !== n.titulo ? el("span", { class: "trecho", text: SB.trecho(n.corpo, 140) }) : null
        ),
        el("div", { class: "acoes-cartao" },
          ui.botao("Organizar", () => organizar(n), "btn-mini"),
          ui.botao("Arquivar", () => SB.acoes.arquivar(n.id, true), "btn-mini"),
          ui.botao("Apagar", () => SB.acoes.apagarCaptura(n.id), "btn-mini perigo"))
      );

    SB.ui.montar(
      main,
      el("header", { class: "cabeca-tela" },
        el("h1", { text: "Inbox" }),
        el("p", { class: "meta", text: itens.length ? `${itens.length} item(ns) esperando organização.` : "Inbox limpa." }),
        paradas ? el("p", { class: "meta", text: `${paradas} parado(s) há mais de 7 dias — vale revisar.` }) : null),
      el("div", { class: "acoes" }, ui.botao("Nova captura", () => SB.captura.abrir({}), "btn-primario")),
      itens.length
        ? el("ul", { class: "lista-cards" }, itens.map(cartao))
        : ui.vazio("Inbox limpa. Nada esperando organização.", ui.botao("Capturar uma ideia", () => SB.captura.abrir({})))
    );
  };

  function organizar(n) {
    const selTipo = el("select", { id: "org-tipo" }, [["nota", "Nota"], ["pendencia", "Pendência"], ["decisao", "Decisão"], ["link", "Link"], ["pessoa", "Pessoa"]]
      .map(([v, r]) => el("option", { value: v, text: r, selected: v === (n.tipo === "captura" ? "nota" : n.tipo) })));
    const selProjeto = el("select", { id: "org-projeto" }, opcoesProjeto(n.projeto));
    const prazo = el("input", { id: "org-prazo", type: "date" });
    const porque = el("textarea", { id: "org-porque", rows: "2", maxlength: "1000" });
    SB.app.modal({
      titulo: "Organizar captura",
      corpo: [ui.campo("Virar", selTipo, "org-tipo"), ui.campo("Projeto", selProjeto, "org-projeto"), ui.campo("Prazo (se for pendência)", prazo, "org-prazo"), ui.campo("Por quê (se for decisão)", porque, "org-porque")],
      textoSalvar: "Organizar",
      aoSalvar: () => {
        const tipo = selTipo.value;
        SB.store.atualizar(n.id, {
          tipo,
          projeto: selProjeto.value,
          processada: true,
          prazo: tipo === "pendencia" ? prazo.value : "",
          status: "aberta",
          porque: tipo === "decisao" ? porque.value : "",
          data: tipo === "decisao" ? SB.hoje() : ""
        });
        SB.app.aviso("Organizada ✓");
        SB.app.render();
      }
    });
  }

  // ---------------------------------------------------------------- Configurações
  SB.views.config = function viewConfig(main) {
    const prefs = SB.store.prefs();
    const ultima = prefs.ultimaExportacao ? new Date(prefs.ultimaExportacao) : null;
    const diasDesde = ultima ? Math.floor((Date.now() - ultima.getTime()) / 86400000) : null;
    const notas = SB.store.notas();
    const memorias = SB.store.memorias();
    const exemplos = SB.store.contarExemplos();
    const alertaBackup = ultima === null ? "Você ainda não exportou nenhum backup." : diasDesde > 7 ? `Faz ${diasDesde} dias desde o último backup. Vale exportar.` : `Último backup: ${SB.fmtDia(SB.diaDe(ultima))}.`;

    const resumo = el("textarea", { id: "resumo-claude", readonly: true, rows: "8", "aria-label": "Resumo para copiar", text: SB.io.resumoParaClaude() });

    const inputArquivo = el("input", { id: "imp-arquivo", type: "file", accept: ".json,.md,application/json,text/markdown" });
    const previa = el("div", { id: "imp-previa", role: "status", class: "meta" });
    let pendente = null;
    const modoSubstituir = el("input", { id: "imp-substituir", type: "radio", name: "imp-modo", value: "substituir" });
    const modoMesclar = el("input", { id: "imp-mesclar", type: "radio", name: "imp-modo", value: "mesclar", checked: true });

    inputArquivo.addEventListener("change", async () => {
      previa.textContent = "Lendo o arquivo…";
      pendente = await SB.io.lerArquivo(inputArquivo.files[0]);
      if (pendente.erro) {
        previa.textContent = pendente.erro;
        pendente = null;
        return;
      }
      const r = SB.store.previaMescla(pendente.notas, pendente.memorias);
      const lidas = pendente.notas.length;
      const lidasMem = pendente.memorias.length;
      const txt = `Arquivo ${pendente.tipo === "json" ? "JSON (backup)" : "Markdown"}: ${lidas} nota(s) e ${lidasMem} memória(s). Mesclar: ${r.novas} nota(s) nova(s), ${r.atualizadas} mais recente(s), ${r.mantidas} mantida(s) como estão; memórias: ${r.memorias.novas} nova(s), ${r.memorias.atualizadas} mais recente(s).${pendente.descartadas ? ` ${pendente.descartadas} item(ns) descartado(s) por não ter formato válido.` : ""} Nada é apagado ao mesclar.`;
      previa.textContent = txt;
      modoSubstituir.disabled = pendente.tipo === "md";
      if (pendente.tipo === "md") modoMesclar.checked = true;
    });

    const aplicarImport = async () => {
      if (!pendente) {
        previa.textContent = "Escolha um arquivo primeiro.";
        return;
      }
      if (modoSubstituir.checked) {
        if (!window.confirm("Substituir tudo deste aparelho pelo arquivo? Um backup do estado atual será baixado antes.")) return;
        SB.io.exportarJSON();
        SB.store.substituirTudo(pendente.notas, pendente.projetos, pendente.memorias, pendente.registro || []);
        SB.app.aviso("Substituído. Backup anterior baixado.");
      } else {
        const r = SB.store.mesclar(pendente.notas, pendente.projetos, pendente.memorias, pendente.registro || []);
        SB.app.aviso(`Mesclado: ${r.novas} nota(s) nova(s), ${r.atualizadas} atualizada(s); ${r.memorias.novas} memória(s) nova(s).`);
      }
      pendente = null;
      inputArquivo.value = "";
      SB.app.render();
    };

    const campoApagar = el("input", { id: "apagar-tudo-txt", type: "text", autocomplete: "off", "aria-describedby": "apagar-ajuda" });
    const btnApagar = el("button", { type: "button", class: "btn perigo", text: "Apagar tudo deste aparelho", disabled: true });
    campoApagar.addEventListener("input", () => {
      btnApagar.disabled = campoApagar.value !== "APAGAR TUDO";
    });
    btnApagar.addEventListener("click", () => {
      if (!window.confirm("Último aviso: todas as notas, pendências, decisões, diário e memórias deste aparelho vão sumir. Continuar?")) return;
      SB.store.apagarTudo();
      SB.app.aviso("Tudo apagado deste aparelho.");
      window.location.hash = "#/inicio";
      SB.app.render();
    });

    const instalar = el("button", { type: "button", class: "btn", id: "btn-instalar", text: "Instalar como app", hidden: !SB.app.podeInstalar() });
    instalar.addEventListener("click", () => SB.app.instalar());

    SB.ui.montar(
      main,
      el("header", { class: "cabeca-tela" }, el("h1", { text: "Configurações" })),
      SB.ui.secao("cfg-dados", "Seus dados",
        el("p", { text: `${notas.length} nota(s), ${memorias.length} memória(s) e ${SB.store.projetos().length} projeto(s) neste aparelho.` }),
        el("p", { class: "meta", text: "Seus dados ficam só neste aparelho e neste navegador. Limpar o navegador apaga. Exporte com frequência." }),
        el("p", { class: diasDesde === null || diasDesde > 7 ? "alerta-texto" : "meta", text: alertaBackup })),
      SB.ui.secao("cfg-export", "Exportar",
        el("p", { class: "meta", text: "O arquivo contém tudo, inclusive o que é privado (notas e memórias). Guarde com cuidado." }),
        el("div", { class: "acoes" },
          ui.botao("Exportar backup (JSON)", () => { if (window.confirm("O arquivo contém todas as suas notas e memórias. Continuar?")) { SB.io.exportarJSON(); SB.app.render(); } }, "btn-primario"),
          ui.botao("Exportar Markdown", () => { if (window.confirm("O arquivo contém todas as suas notas e memórias. Continuar?")) { SB.io.exportarMarkdown(); SB.app.render(); } }),
          ui.botao("Exportar sem a camada pessoal", () => { if (window.confirm("Gera um backup JSON sem memórias pessoais e sem notas de pessoas. Continuar?")) { SB.io.exportarJSON({ semPessoal: true }); SB.app.render(); } })),
        el("label", { class: "rotulo", for: "resumo-claude", text: "Resumo para o Claude" }),
        resumo,
        ui.botao("Copiar resumo para o Claude", () => SB.app.copiar(resumo.value))),
      SB.ui.secao("cfg-import", "Importar",
        el("p", { class: "meta", text: "Importar nunca apaga por conta própria. Mesclar é o padrão." }),
        ui.campo("Arquivo (.json ou .md)", inputArquivo, "imp-arquivo"),
        previa,
        el("fieldset", { class: "chips-radio" }, el("legend", { class: "rotulo", text: "Modo" }),
          el("label", { class: "chip" }, modoMesclar, " Mesclar (recomendado)"),
          el("label", { class: "chip" }, modoSubstituir, " Substituir tudo (faz backup antes)")),
        ui.botao("Importar", aplicarImport, "btn-primario")),
      SB.ui.secao("cfg-exemplos", "Exemplos",
        el("p", { class: "meta", text: exemplos ? `${exemplos} item(ns) de exemplo, fictícios.` : "Nenhum exemplo neste aparelho." }),
        exemplos ? ui.botao("Apagar exemplos", () => { if (window.confirm("Apagar só os exemplos fictícios?")) { SB.store.apagarExemplos(); SB.app.aviso("Exemplos apagados."); SB.app.render(); } }) : null),
      SB.ui.secao("cfg-instalar", "Instalar no celular",
        el("p", { text: "iPhone (Safari): Compartilhar → Adicionar à Tela de Início." }),
        el("p", { class: "meta", text: "No iPhone, instale primeiro e importe pelo app da tela inicial: o Safari e o app instalado guardam os dados separados." }),
        el("p", { text: "Android (Chrome): menu ⋮ → Instalar app." }),
        instalar),
      SB.ui.secao("cfg-apagar", "Apagar tudo",
        el("p", { class: "meta", id: "apagar-ajuda", text: "Para confirmar, digite APAGAR TUDO. Exporte um backup antes." }),
        ui.campo("Confirmação", campoApagar, "apagar-tudo-txt"),
        btnApagar),
      SB.ui.secao("cfg-sobre", "Sobre",
        el("p", { class: "meta", text: "Segundo Cérebro · v2 (memória de IA) · sem conta, sem servidor, sem rastreadores nem analytics." }),
        el("p", { class: "meta", text: "Privacidade: suas notas e memórias ficam só neste aparelho (localStorage) e nada é enviado para servidor nenhum. A página é hospedada no GitHub Pages, que, como hospedeiro, pode registrar dados técnicos de acesso (como IP e navegador) — seu conteúdo não vai para lá. Texto informativo." }))
    );
  };

  SB.views.rota = rota;
})();
