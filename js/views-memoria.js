/*
 * Tela "Memória" (#/memoria): linha do tempo, cartões com força, "Lembrar disso",
 * esquecer com Desfazer, apagar de vez com confirmação, filtros e "Perguntar à memória" com fontes.
 * Tudo montado com SB.el (textContent). Nenhum innerHTML com dado do usuário.
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;
  const el = SB.el;
  SB.views = SB.views || {};

  const ROTULO = {
    fato: "Fato",
    preferencia: "Preferência",
    decisao: "Decisão",
    pessoa: "Pessoa",
    projeto: "Projeto",
    rotina: "Rotina"
  };
  const SITUACOES = [
    ["", "Todas"],
    ["fixadas", "Fixadas"],
    ["enfraquecendo", "Enfraquecendo"],
    ["esquecidas", "Esquecidas"]
  ];
  /** Desfazer de "Esquecer" fica disponível por 10 s (plano 03). */
  const DESFAZER_MS = 10000;

  const pluralMem = (n) => `${n} ${n === 1 ? "memória" : "memórias"}`;

  function botao(texto, onclick, variante) {
    return el("button", { type: "button", class: `btn btn-mini ${variante || ""}`.trim(), text: texto, onclick });
  }

  function origemDe(m) {
    return m.fonte.ref ? SB.store.nota(m.fonte.ref) : null;
  }

  /** Medidor de força: bolinhas + rótulo em texto. Cor nunca é o único sinal. */
  function medidor(m) {
    const f = SB.memoria.forca(m);
    const rotulo = f.fixada ? "Fixada" : f.rotulo;
    return el(
      "div",
      { class: "forca" },
      el(
        "span",
        {
          class: "bolinhas",
          role: "meter",
          "aria-valuemin": "0",
          "aria-valuemax": "5",
          "aria-valuenow": String(f.nivel),
          "aria-label": `Força da memória: ${rotulo.toLowerCase()}, ${f.nivel} de 5`
        },
        [1, 2, 3, 4, 5].map((i) => el("span", { class: i <= f.nivel ? "bolinha on" : "bolinha", "aria-hidden": "true" }))
      ),
      el("span", { class: f.enfraquecendo ? "meta alerta-texto" : "meta", text: f.enfraquecendo ? "Enfraquecendo: reforce ou deixe ir" : rotulo })
    );
  }

  function cartao(m, acoes) {
    const origem = origemDe(m);
    const etiquetaTempo = [SB.tempoRelativo(m.criadaEm), m.vezesLembrada ? `usada ${m.vezesLembrada}×` : ""].filter(Boolean).join(" · ");
    return el(
      "li",
      { class: "linha-tempo-item" },
      el(
        "article",
        { class: `cartao memoria tipo-${m.tipo}`, "aria-label": `${ROTULO[m.tipo]}: ${m.afirmacao}` },
        el(
          "div",
          { class: "meta-linha" },
          el("span", { class: "selo", text: ROTULO[m.tipo].toUpperCase() }),
          m.exemplo ? el("span", { class: "selo", text: "EXEMPLO" }) : null,
          m.fixada ? el("span", { class: "selo", text: "FIXADA" }) : null,
          m.status === "esquecida" ? el("span", { class: "selo", text: "ESQUECIDA" }) : null,
          el("time", { class: "meta mono", datetime: SB.diaDe(m.criadaEm), text: etiquetaTempo })
        ),
        el("p", { class: "cartao-titulo", text: m.afirmacao }),
        m.detalhe ? el("p", { class: "trecho", text: SB.trecho(m.detalhe, 200) }) : null,
        origem ? el("a", { class: "meta", href: `#/nota/${encodeURIComponent(origem.id)}`, text: `Origem: ${origem.titulo}` }) : null,
        medidor(m),
        el("div", { class: "acoes-cartao" }, acoes)
      )
    );
  }

  /** Grupo da linha do tempo pela data de criação. */
  function grupoDoTempo(m, hoje) {
    const dia = SB.diaDe(m.criadaEm);
    if (dia === hoje) return "hoje";
    if (SB.diasEntre(dia, hoje) < 7) return "semana";
    return "antes";
  }

  /** Diálogo "Lembrar disso" (criar) ou "Editar" (existente). Enter guarda; Shift+Enter quebra linha. */
  function abrirFormulario(existente, aoMudar) {
    const dlg = document.getElementById("dlg-geral");
    dlg.replaceChildren();
    const erro = el("p", { id: "mem-erro", class: "alerta-texto", role: "alert" });
    const campo = el("textarea", {
      id: "mem-texto",
      rows: "3",
      "aria-describedby": "mem-erro",
      placeholder: "O que devo lembrar? Ex.: reunião de sexta é sempre às 9h"
    });
    campo.value = existente ? existente.afirmacao : "";
    const tipoAtual = existente ? existente.tipo : "fato";
    const escolhas = SB.store.memoriaTipos.map((valor) =>
      el("label", { class: "chip" }, el("input", { type: "radio", name: "mem-tipo", value: valor, checked: tipoAtual === valor }), ` ${ROTULO[valor]}`)
    );
    const fixar = el("input", { id: "mem-fixar", type: "checkbox", checked: existente?.fixada === true });
    const cancelar = el("button", { type: "button", class: "btn", text: "Cancelar", onclick: () => dlg.close() });
    const salvar = el("button", { type: "submit", class: "btn btn-primario", text: existente ? "Guardar alterações" : "Guardar memória" });

    const form = el(
      "form",
      {
        class: "captura-form",
        method: "dialog",
        onsubmit: (ev) => {
          ev.preventDefault();
          const afirmacao = campo.value.trim();
          if (!afirmacao) {
            erro.textContent = "Escreva o que devo lembrar.";
            campo.focus();
            return;
          }
          const tipo = form.querySelector('input[name="mem-tipo"]:checked')?.value || "fato";
          const fixada = fixar.checked;
          let mensagem;
          if (existente) {
            const salvo = SB.store.atualizarMemoria(existente.id, { afirmacao, tipo, fixada });
            mensagem = salvo ? "Memória atualizada ✓" : "Não encontrei essa memória.";
          } else {
            const r = SB.store.criarMemoria({ afirmacao, tipo, fixada, fonte: { tipo: "usuario", ref: "" } });
            if (!r) mensagem = "Não consegui guardar agora.";
            else mensagem = r.nova ? "Guardado na memória ✓" : "Essa memória já existia. Reforcei ✓";
          }
          dlg.close();
          SB.app.aviso(mensagem);
          aoMudar();
        }
      },
      el("h2", { class: "dlg-titulo", text: existente ? "Editar memória" : "Lembrar disso" }),
      el("label", { for: "mem-texto", class: "rotulo", text: "O que devo lembrar" }),
      campo,
      erro,
      el("fieldset", { class: "chips-radio" }, el("legend", { class: "rotulo", text: "Tipo" }), escolhas),
      el("label", { class: "chip" }, fixar, " Fixar (nunca enfraquece)"),
      el("div", { class: "acoes-dlg" }, cancelar, salvar)
    );
    campo.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !ev.shiftKey) {
        ev.preventDefault();
        form.requestSubmit();
      }
    });
    dlg.append(form);
    dlg.showModal();
    campo.focus();
  }

  /** Confirmação de "Apagar de vez": foco em Cancelar, sem desfazer. */
  function confirmarApagar(m, aoMudar) {
    const dlg = document.getElementById("dlg-geral");
    dlg.replaceChildren();
    const cancelar = el("button", { type: "button", class: "btn", text: "Cancelar", onclick: () => dlg.close() });
    const apagar = el("button", {
      type: "button",
      class: "btn perigo",
      text: "Apagar",
      onclick: () => {
        SB.store.removerMemoria(m.id);
        dlg.close();
        SB.app.aviso("Memória apagada para sempre.");
        aoMudar();
      }
    });
    dlg.append(
      el(
        "div",
        { class: "captura-form" },
        el("h2", { class: "dlg-titulo", text: "Apagar esta memória para sempre?" }),
        el("p", { class: "meta", text: `"${m.afirmacao}"` }),
        el("p", { text: "Não dá para desfazer. Exportações antigas podem ainda ter este item." }),
        el("div", { class: "acoes-dlg" }, cancelar, apagar)
      )
    );
    dlg.showModal();
    cancelar.focus();
  }

  /** Uma fonte da resposta: texto destacado, confiança em palavras e ações de reforço. */
  function citacao(res, numero, termos) {
    const item = res.item;
    const tipoTexto = item.tipo === "memoria" ? ROTULO[item.origem.tipo].toUpperCase() : "NOTA";
    const confianca = item.tipo === "memoria" ? SB.memoria.confiancaTexto(item.confianca) : "alta";
    const metaTexto = [
      res.incerto ? "confiança baixa, confira" : `confiança ${confianca}`,
      res.viaGrafo ? `ligada a: ${res.viaGrafo}` : "",
      SB.tempoRelativo(item.atualizadaEm)
    ]
      .filter(Boolean)
      .join(" · ");
    const acoesEl = el("div", { class: "acoes-cartao" });
    const li = el(
      "li",
      { class: "cartao" },
      el("span", { class: "mem-ref mono", text: `[${numero}] ` }),
      el("span", { class: "selo", text: tipoTexto }),
      res.incerto ? el("span", { class: "selo", text: "INCERTA" }) : null,
      el("p", { class: "cartao-titulo" }, SB.busca.comDestaque(item.titulo, termos)),
      res.trecho ? el("p", { class: "trecho" }, SB.busca.comDestaque(res.trecho, termos)) : null,
      el("p", { class: "meta", text: metaTexto }),
      acoesEl
    );
    if (item.tipo === "memoria") {
      acoesEl.append(
        botao("Isso mesmo", () => {
          SB.store.reforcarMemoria(item.id);
          acoesEl.replaceChildren(el("span", { class: "meta", text: "Reforçada ✓" }));
          SB.app.aviso("Memória reforçada.");
        }),
        botao("Não é isso", () => {
          const atual = SB.store.memoria(item.id);
          if (atual) SB.store.atualizarMemoria(item.id, { confianca: Math.max(0.1, atual.confianca - 0.1) });
          li.remove();
          SB.app.aviso("Anotado: vou confiar menos nisso.");
        })
      );
    } else {
      acoesEl.append(el("a", { class: "btn btn-mini", href: `#/nota/${encodeURIComponent(item.id)}`, text: "Abrir nota" }));
    }
    return li;
  }

  SB.views.memoria = function viewMemoria(main) {
    const filtros = { tipo: "", situacao: "", busca: "" };
    const chips = [];
    let atualizarChips = () => {};
    const lista = el("div", { id: "mem-lista" });
    const contagem = el("p", { class: "meta", id: "mem-contagem", role: "status" });
    const contexto = el("p", { class: "contexto", id: "mem-contexto" });
    const campoBusca = el("input", {
      id: "mem-busca",
      type: "search",
      autocomplete: "off",
      placeholder: "Buscar na memória…",
      "aria-label": "Buscar na memória"
    });
    const perguntaCampo = el("input", {
      id: "mem-pergunta",
      type: "search",
      autocomplete: "off",
      placeholder: "Ex.: o que eu decidi sobre o preço?",
      "aria-describedby": "mem-pergunta-ajuda"
    });
    const respostaArea = el("div", { id: "mem-resposta", class: "mem-resposta", "aria-live": "polite" });

    const atualizarContexto = () => {
      const ativas = SB.store.memoriasAtivas();
      const fixadas = ativas.filter((m) => m.fixada).length;
      const enfraquecendo = ativas.filter((m) => !m.fixada && SB.memoria.forca(m).enfraquecendo).length;
      contexto.textContent = `${pluralMem(ativas.length)} · ${fixadas} fixada(s) · ${enfraquecendo} enfraquecendo`;
    };

    const atualizar = () => {
      atualizarContexto();
      desenharLista();
    };

    /** Botões por estado: ativa (reforçar, fixar, editar, esquecer, apagar) ou esquecida (restaurar, apagar). */
    const acoesDe = (m) => {
      if (m.status === "esquecida") {
        return [
          botao("Restaurar", () => {
            SB.store.atualizarMemoria(m.id, { status: "ativa" });
            SB.app.aviso("Memória restaurada.");
            atualizar();
          }),
          botao("Apagar de vez", () => confirmarApagar(m, atualizar), "perigo")
        ];
      }
      return [
        botao("Reforçar", () => {
          SB.store.reforcarMemoria(m.id);
          SB.app.aviso("Memória reforçada.");
          atualizar();
        }),
        botao(m.fixada ? "Desafixar" : "Fixar", () => {
          SB.store.atualizarMemoria(m.id, { fixada: !m.fixada });
          atualizar();
        }),
        botao("Editar", () => abrirFormulario(m, atualizar)),
        botao("Esquecer", () => {
          const r = SB.store.esquecerMemoria(m.id);
          SB.app.aviso("Esquecida: não é mais usada. Exportações antigas ainda podem ter este item.", {
            acao: "Desfazer",
            duracao: DESFAZER_MS,
            fn: () => SB.store.atualizarMemoria(m.id, { status: r ? r.anterior : "ativa" })
          });
          atualizar();
        }),
        botao("Apagar de vez", () => confirmarApagar(m, atualizar), "perigo")
      ];
    };

    const desenharLista = () => {
      const hoje = SB.hoje();
      const termos = SB.norm(filtros.busca).split(/\s+/).filter(Boolean);
      const statusAlvo = filtros.situacao === "esquecidas" ? "esquecida" : "ativa";
      const filtradas = SB.store
        .memorias()
        .filter((m) => {
          if (m.status !== statusAlvo) return false;
          if (filtros.tipo && m.tipo !== filtros.tipo) return false;
          if (filtros.situacao === "fixadas" && !m.fixada) return false;
          if (filtros.situacao === "enfraquecendo" && (m.fixada || !SB.memoria.forca(m).enfraquecendo)) return false;
          if (termos.length) {
            const alvo = SB.norm([m.afirmacao, m.detalhe, m.tags.join(" "), SB.store.nomeProjeto(m.projeto)].join(" "));
            if (!termos.every((t) => alvo.includes(t))) return false;
          }
          return true;
        })
        .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));

      lista.replaceChildren();
      contagem.textContent = filtradas.length ? pluralMem(filtradas.length) : "";

      if (!SB.store.memorias().length) {
        lista.append(SB.ui.vazio("Ainda não lembro de nada.", SB.ui.botao("Lembrar disso", () => abrirFormulario(null, atualizar), "btn-primario")));
        return;
      }
      if (!filtradas.length) {
        lista.append(
          SB.ui.vazio(
            "Nada por aqui com esses filtros.",
            SB.ui.botao(
              "Limpar filtros",
              () => {
                filtros.tipo = "";
                filtros.situacao = "";
                filtros.busca = "";
                campoBusca.value = "";
                atualizarChips();
                desenharLista();
              },
              ""
            )
          )
        );
        return;
      }

      const grupos = { hoje: [], semana: [], antes: [] };
      for (const m of filtradas) grupos[grupoDoTempo(m, hoje)].push(m);
      for (const [chave, rotulo] of [
        ["hoje", "Hoje"],
        ["semana", "Esta semana"],
        ["antes", "Antes"]
      ]) {
        if (!grupos[chave].length) continue;
        const idTitulo = `mem-grupo-${chave}`;
        lista.append(
          el(
            "section",
            { class: "bloco", "aria-labelledby": idTitulo },
            el("h2", { id: idTitulo, class: "h-grupo", text: `${rotulo} (${grupos[chave].length})` }),
            el("ol", { class: "linha-tempo-memoria" }, grupos[chave].map((m) => cartao(m, acoesDe(m))))
          )
        );
      }
    };

    const grupoChips = (nomeGrupo, chave, opcoes) => {
      const botoes = opcoes.map(([valor, texto]) => {
        const b = el("button", { type: "button", class: "chip", text: texto });
        b.addEventListener("click", () => {
          filtros[chave] = valor;
          atualizarChips();
          desenharLista();
        });
        chips.push({ b, chave, valor });
        return b;
      });
      return el("div", { class: "filtros", role: "group", "aria-label": nomeGrupo }, botoes);
    };

    atualizarChips = () => {
      for (const { b, chave, valor } of chips) b.setAttribute("aria-pressed", String(filtros[chave] === valor));
    };

    const opcoesTipo = [["", "Todas"], ...SB.store.memoriaTipos.map((t) => [t, ROTULO[t]])];
    const linhaFiltros = [grupoChips("Filtrar por tipo", "tipo", opcoesTipo), grupoChips("Filtrar por situação", "situacao", SITUACOES)];

    campoBusca.addEventListener("input", () => {
      filtros.busca = campoBusca.value;
      desenharLista();
    });

    const perguntar = () => {
      const pergunta = perguntaCampo.value.trim();
      respostaArea.replaceChildren();
      if (!pergunta) {
        respostaArea.append(el("p", { class: "meta", text: "Escreva uma pergunta para eu procurar." }));
        return;
      }
      const r = SB.memoria.recordar(pergunta, { limite: 6 });
      if (!r.resultados.length) {
        respostaArea.append(
          el("p", { text: "Não lembro disso ainda." }),
          el("button", { type: "button", class: "btn", text: "Capturar a pergunta", onclick: () => SB.captura.abrir({ texto: pergunta }) })
        );
        return;
      }
      respostaArea.append(el("p", { class: "meta", text: `Pelo que eu lembro (${r.resultados.length} fonte(s)):` }));
      if (r.pares.length) {
        const [a, b] = r.pares[0];
        respostaArea.append(
          el("p", { class: "alerta-texto", text: `Tenho duas versões sobre isso: "${a.item.titulo}" e "${b.item.titulo}". Você decide qual vale.` })
        );
      }
      respostaArea.append(el("ul", { class: "lista-cards" }, r.resultados.map((res, i) => citacao(res, i + 1, r.termos))));
    };

    SB.ui.montar(
      main,
      el("header", { class: "cabeca-tela" }, el("h1", { text: "Memória" }), contexto),
      el("div", { class: "acoes" }, el("button", { type: "button", class: "btn btn-primario btn-memoria-topo", text: "Lembrar disso", onclick: () => abrirFormulario(null, atualizar) })),
      el(
        "section",
        { class: "bloco", "aria-labelledby": "mem-perg-titulo" },
        el("h2", { id: "mem-perg-titulo", class: "h-grupo", text: "Perguntar à memória" }),
        el(
          "form",
          {
            role: "search",
            class: "busca-form",
            onsubmit: (ev) => {
              ev.preventDefault();
              perguntar();
            }
          },
          el("label", { for: "mem-pergunta", class: "rotulo", text: "O que você quer lembrar?" }),
          el("div", { class: "linha-busca" }, perguntaCampo, el("button", { type: "submit", class: "btn btn-primario", text: "Perguntar" }))
        ),
        el("p", { id: "mem-pergunta-ajuda", class: "meta", text: "Respondo só com o que está guardado aqui, citando cada fonte." }),
        respostaArea
      ),
      el(
        "section",
        { class: "bloco", "aria-labelledby": "mem-lista-titulo" },
        el("h2", { id: "mem-lista-titulo", class: "h-grupo", text: "Linha do tempo" }),
        el("div", { class: "linha-busca" }, campoBusca),
        linhaFiltros,
        contagem,
        lista
      ),
      el("p", { class: "meta", text: "Tudo fica neste aparelho. Nada sai daqui." }),
      el("a", { class: "meta", href: "#/config", text: "Exportar memória" })
    );

    atualizarChips();
    atualizarContexto();
    desenharLista();
  };
})();
