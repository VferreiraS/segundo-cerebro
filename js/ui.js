/*
 * Peças visuais compartilhadas. Tudo construído com SB.el (sem innerHTML).
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;

  const ROTULO_TIPO = {
    nota: "Nota",
    link: "Link",
    pessoa: "Pessoa",
    captura: "Captura",
    pendencia: "Pendência",
    decisao: "Decisão",
    diario: "Diário"
  };

  SB.ui = {
    rotuloTipo: (tipo) => ROTULO_TIPO[tipo] || "Nota",

    /** append que descarta null/undefined/false (append nativo escreveria "null"). */
    montar(alvo, ...filhos) {
      alvo.append(...filhos.flat(Infinity).filter((f) => f !== null && f !== undefined && f !== false));
      return alvo;
    },

    /** Ponto de cor de projeto: a cor vai por custom property (CSP sem style inline). */
    ponto(projetoId) {
      const p = projetoId ? SB.store.projeto(projetoId) : null;
      const span = SB.el("span", { class: "ponto", "aria-hidden": "true" });
      span.style.setProperty("--cor", p ? p.cor : "var(--text-3)");
      return span;
    },

    rotuloProjeto(projetoId) {
      const p = projetoId ? SB.store.projeto(projetoId) : null;
      return p ? SB.el("span", { class: "projeto-rotulo" }, SB.ui.ponto(projetoId), p.nome) : null;
    },

    vazio(texto, acao) {
      return SB.el("div", { class: "vazio" }, SB.el("p", { text: texto }), acao || null);
    },

    botao(texto, onclick, variante) {
      return SB.el("button", { type: "button", class: `btn ${variante || ""}`.trim(), text: texto, onclick });
    },

    link(texto, href, variante) {
      return SB.el("a", { class: `btn ${variante || ""}`.trim(), href, text: texto });
    },

    /** Situação do prazo: vencido (danger), hoje/amanhã (warn) ou data. */
    prazo(p) {
      if (!p.prazo) return null;
      const hoje = SB.hoje();
      const dias = SB.diasEntre(hoje, p.prazo);
      if (p.status === "feita") return { texto: SB.fmtDia(p.prazo), classe: "" };
      if (dias < 0) return { texto: `vencida · ${SB.fmtDia(p.prazo)}`, classe: "perigo" };
      if (dias === 0) return { texto: "hoje", classe: "alerta" };
      if (dias === 1) return { texto: "amanhã", classe: "alerta" };
      return { texto: SB.fmtDia(p.prazo), classe: "" };
    },

    /** Linha de pendência: checkbox redondo (alvo 44px) + título + projeto + prazo. */
    linhaPendencia(p, opcoes) {
      const feita = p.status === "feita";
      const prazo = SB.ui.prazo(p);
      const check = SB.el(
        "button",
        {
          type: "button",
          class: `check ${feita ? "feito" : ""}`.trim(),
          "aria-pressed": String(feita),
          "aria-label": `${feita ? "Reabrir" : "Marcar como feita"}: ${p.titulo}`,
          id: `chk-${p.id}`,
          onclick: () => SB.acoes.alternarPendencia(p.id)
        },
        SB.el("span", { class: "check-visual", "aria-hidden": "true" })
      );
      const meta = SB.el(
        "div",
        { class: "meta-linha" },
        SB.ui.rotuloProjeto(p.projeto),
        prazo ? SB.el("span", { class: `prazo ${prazo.classe}`, text: prazo.texto }) : null,
        opcoes?.extra ? opcoes.extra : null
      );
      return SB.el(
        "li",
        { class: `linha-pend ${feita ? "concluida" : ""}`.trim() },
        check,
        SB.el("div", { class: "corpo-linha" }, SB.el("a", { class: "titulo", href: `#/nota/${encodeURIComponent(p.id)}`, text: p.titulo }), meta)
      );
    },

    /** Cartão de nota para listas. */
    cartaoNota(n) {
      const meta = [SB.ui.rotuloTipo(n.tipo), n.projeto ? SB.store.nomeProjeto(n.projeto) : "", SB.tempoRelativo(n.atualizadaEm)].filter(Boolean);
      return SB.el(
        "li",
        { class: "cartao" },
        SB.el("a", { class: "cartao-link", href: `#/nota/${encodeURIComponent(n.id)}` },
          SB.el("span", { class: "meta", text: meta.join(" · ") }),
          SB.el("span", { class: "cartao-titulo", text: n.titulo }),
          n.corpo ? SB.el("span", { class: "trecho", text: SB.trecho(n.corpo, 120) }) : null
        )
      );
    },

    /** Cartão de decisão: borda dourada, selo DECISÃO, por quê, substituição. */
    cartaoDecisao(d) {
      const substituta = d.substituidaPor ? SB.store.nota(d.substituidaPor) : null;
      return SB.el(
        "li",
        { class: "cartao decisao" },
        SB.el("span", { class: "selo", text: "DECISÃO" }),
        SB.el("a", { class: "cartao-link", href: `#/nota/${encodeURIComponent(d.id)}` },
          SB.el("span", { class: "cartao-titulo", text: d.titulo }),
          d.porque ? SB.el("span", { class: "trecho", text: SB.trecho(d.porque, 200) }) : null
        ),
        SB.el(
          "div",
          { class: "meta-linha" },
          d.data ? SB.el("span", { class: "meta mono", text: SB.fmtDia(d.data) }) : null,
          SB.ui.rotuloProjeto(d.projeto),
          substituta
            ? SB.el("a", { class: "meta", href: `#/nota/${encodeURIComponent(substituta.id)}`, text: `substituída por → ${substituta.titulo}` })
            : null
        )
      );
    },

    secao(id, titulo, ...filhos) {
      return SB.el("section", { class: "bloco", "aria-labelledby": id }, SB.el("h2", { id, class: "h-grupo", text: titulo }), ...filhos);
    },

    campo(rotulo, controle, id) {
      return SB.el("div", { class: "campo" }, SB.el("label", { for: id, class: "rotulo", text: rotulo }), controle);
    }
  };
})();
