/*
 * Início (o painel de 5 segundos) e página de cada projeto.
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;
  SB.views = SB.views || {};

  const DIAS_ATIVIDADE = 7;

  function saudacao() {
    const h = new Date().getHours();
    if (h < 12) return "Bom dia";
    if (h < 18) return "Boa tarde";
    return "Boa noite";
  }

  /** Pendências de hoje: horizonte "hoje" ou prazo já chegado, ainda abertas. */
  function pendenciasDeHoje() {
    const hoje = SB.hoje();
    return SB.store
      .pendencias()
      .filter((p) => p.status !== "feita" && (p.horizonte === "hoje" || (p.prazo && p.prazo <= hoje)))
      .sort((a, b) => (a.prazo || hoje).localeCompare(b.prazo || hoje));
  }

  function ultimaCaptura() {
    const capturas = SB.store.notas().filter((n) => n.tipo === "captura" || n.tipo === "link");
    if (!capturas.length) return null;
    return capturas.reduce((a, b) => (a.criadaEm > b.criadaEm ? a : b));
  }

  /** Atividade dos últimos 7 dias de um projeto (ou geral se nulo): bolinhas. */
  function atividade(projetoId) {
    const hoje = SB.hoje();
    const dias = [];
    for (let i = DIAS_ATIVIDADE - 1; i >= 0; i -= 1) dias.push(SB.somarDias(hoje, -i));
    const tocados = new Set();
    for (const n of SB.store.notas()) {
      if (projetoId && n.projeto !== projetoId) continue;
      tocados.add(SB.diaDe(n.criadaEm));
      tocados.add(SB.diaDe(n.atualizadaEm));
    }
    return dias.map((d) => tocados.has(d));
  }

  function cartaoProjeto(p) {
    const abertas = SB.store.pendencias().filter((x) => x.projeto === p.id && x.status !== "feita").length;
    const notas = SB.store.notas().filter((x) => x.projeto === p.id && !x.arquivada);
    const ultima = notas.length ? notas.reduce((a, b) => (a.atualizadaEm > b.atualizadaEm ? a : b)) : null;
    const ativos = atividade(p.id);
    const contagem = ativos.filter(Boolean).length;
    return SB.el(
      "li",
      { class: "cartao-projeto-item" },
      SB.el(
        "a",
        { class: "cartao-projeto", href: `#/projeto/${encodeURIComponent(p.id)}` },
        SB.el("span", { class: "linha-nome" }, SB.ui.ponto(p.id), SB.el("span", { class: "nome", text: p.nome }), SB.el("span", { class: "seta", "aria-hidden": "true", text: "›" })),
        SB.el("span", { class: "descricao", text: p.descricao }),
        SB.el(
          "span",
          { class: "meta mono" },
          `${abertas} pendência${abertas === 1 ? "" : "s"}`,
          ultima ? ` · última nota ${SB.tempoRelativo(ultima.atualizadaEm)}` : " · sem notas ainda"
        ),
        SB.el(
          "span",
          { class: "atividade", "aria-label": `Atividade: ${contagem} de ${DIAS_ATIVIDADE} dias com registro` },
          ativos.map((on) => SB.el("span", { class: on ? "dia on" : "dia" }))
        )
      )
    );
  }

  /** Revisão da semana: só sexta a domingo. */
  function revisaoDaSemana() {
    const hoje = SB.hoje();
    const diaSemana = new Date(`${hoje}T12:00:00`).getDay(); // 0 dom … 5 sex, 6 sáb
    if (!(diaSemana === 5 || diaSemana === 6 || diaSemana === 0)) return null;
    const atrasadas = SB.store.pendencias().filter((p) => p.status !== "feita" && p.prazo && p.prazo < hoje);
    const inboxParada = SB.store.inbox().filter((n) => SB.diasEntre(SB.diaDe(n.criadaEm), hoje) > 7);
    const semRevisao = SB.store
      .decisoes()
      .filter((d) => !d.substituidaPor && d.data && SB.diasEntre(d.data, hoje) > 90);
    return SB.el(
      "section",
      { class: "bloco revisao", "aria-labelledby": "rev-titulo" },
      SB.el("h2", { id: "rev-titulo", class: "h-grupo", text: "Revisão da semana" }),
      SB.el(
        "ul",
        { class: "lista-simples" },
        SB.el("li", null, SB.el("a", { href: "#/pendencias", text: `${atrasadas.length} pendência(s) vencida(s)` })),
        SB.el("li", null, SB.el("a", { href: "#/captura", text: `${inboxParada.length} captura(s) paradas há mais de 7 dias` })),
        SB.el("li", null, SB.el("a", { href: "#/decisoes", text: `${semRevisao.length} decisão(ões) para rever` }))
      )
    );
  }

  SB.views.inicio = function viewInicio(main) {
    const agora = new Date();
    const pendHoje = pendenciasDeHoje();
    const captura = ultimaCaptura();
    const recentes = SB.store
      .notas()
      .filter((n) => !n.arquivada)
      .sort((a, b) => b.atualizadaEm.localeCompare(a.atualizadaEm))
      .slice(0, 5);

    const contexto = [
      `${pendHoje.length} pendência${pendHoje.length === 1 ? "" : "s"} hoje`,
      captura ? `última captura ${SB.tempoRelativo(captura.criadaEm)}` : "sem capturas ainda"
    ].join(" · ");

    // Captura rápida embutida no Início: Enter guarda e limpa; confirmação discreta.
    const campo = SB.el("textarea", {
      id: "cap-rapida",
      rows: "1",
      "aria-label": "Captura rápida",
      placeholder: "Jogar uma ideia, link ou lembrete…"
    });
    const aviso = SB.el("p", { class: "meta", id: "cap-rapida-aviso", role: "status" });
    const enviar = () => {
      const nota = SB.captura.guardar({ texto: campo.value });
      if (!nota) {
        aviso.textContent = "Escreva algo antes de guardar.";
        return;
      }
      campo.value = "";
      aviso.textContent = "Na inbox ✓";
      campo.focus();
    };
    campo.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !ev.shiftKey) {
        ev.preventDefault();
        enviar();
      }
    });

    const heroi = SB.el("p", { class: "numero-heroi mono", "aria-hidden": "true", text: String(pendHoje.length) });

    SB.ui.montar(
      main,
      SB.el(
        "header",
        { class: "cabeca-tela" },
        SB.el("h1", { text: saudacao() }),
        SB.el("p", { class: "meta", text: SB.fmtDiaLongo(agora) }),
        SB.el("p", { class: "contexto", text: contexto })
      ),
      SB.el(
        "section",
        { class: "bloco hoje", "aria-labelledby": "hoje-titulo" },
        SB.el("h2", { id: "hoje-titulo", class: "h-grupo", text: "Hoje" }),
        SB.el(
          "div",
          { class: "hoje-topo" },
          heroi,
          SB.el("p", { class: "meta", text: pendHoje.length ? `${pendHoje.length} pendente(s) para hoje` : "Nada pendente para hoje." }),
          SB.el("span", { class: "sr-only", text: `${pendHoje.length} pendências para hoje` })
        ),
        pendHoje.length
          ? SB.el("ul", { class: "lista-pend" }, pendHoje.slice(0, 3).map((p) => SB.ui.linhaPendencia(p)))
          : SB.ui.vazio("Nada pendente para hoje.", SB.ui.link("Ver a semana", "#/pendencias")),
        pendHoje.length > 3 ? SB.el("a", { class: "meta", href: "#/pendencias", text: `Ver todas (${pendHoje.length})` }) : null
      ),
      SB.el(
        "section",
        { class: "bloco captura-rapida", "aria-labelledby": "cap-rapida-titulo" },
        SB.el("h2", { id: "cap-rapida-titulo", class: "sr-only", text: "Captura rápida" }),
        SB.el("div", { class: "linha-busca" }, campo, SB.el("button", { type: "button", class: "btn btn-primario", text: "Guardar", onclick: enviar })),
        aviso
      ),
      SB.el(
        "section",
        { class: "bloco", "aria-labelledby": "proj-titulo" },
        SB.el("h2", { id: "proj-titulo", class: "h-grupo", text: "Projetos" }),
        SB.el("ul", { class: "grade-projetos" }, SB.store.projetos().map(cartaoProjeto))
      ),
      SB.ui.secao(
        "rec-titulo",
        "Mudou recentemente",
        recentes.length
          ? SB.el(
              "ol",
              { class: "lista-recentes" },
              recentes.map((n) =>
                SB.el(
                  "li",
                  null,
                  SB.el("a", { href: `#/nota/${encodeURIComponent(n.id)}`, text: n.titulo }),
                  SB.el("span", { class: "meta mono", text: SB.tempoRelativo(n.atualizadaEm) })
                )
              )
            )
          : SB.ui.vazio("Nenhuma nota ainda.", SB.ui.botao("Nova captura", () => SB.captura.abrir({})))
      ),
      SB.el(
        "section",
        { class: "bloco", "aria-labelledby": "mini-titulo" },
        SB.el("h2", { id: "mini-titulo", class: "h-grupo", text: "Conexões" }),
        SB.el("div", { id: "mini-grafo", class: "mini-grafo" }),
        SB.ui.link("Abrir grafo", "#/grafo")
      ),
      revisaoDaSemana(),
      SB.el(
        "nav",
        { class: "atalhos-tela", "aria-label": "Mais telas" },
        SB.el("a", { class: "btn", href: "#/pendencias", text: "Pendências" }),
        SB.el("a", { class: "btn", href: "#/decisoes", text: "Decisões" }),
        SB.el("a", { class: "btn", href: "#/memoria", text: "Memória" }),
        SB.el("a", { class: "btn", href: "#/captura", text: "Inbox" }),
        SB.el("a", { class: "btn", href: "#/notas", text: "Notas" }),
        SB.el("a", { class: "btn", href: "#/config", text: "Configurações" })
      )
    );
    if (SB.grafo?.miniatura) SB.grafo.miniatura(document.getElementById("mini-grafo"), {});
  };

  SB.views.projeto = function viewProjeto(main, params) {
    const p = SB.store.projeto(params.id);
    if (!p) {
      main.append(SB.el("h1", { text: "Projeto não encontrado" }), SB.ui.vazio("Este projeto não existe neste aparelho.", SB.ui.link("Voltar ao início", "#/inicio")));
      return;
    }
    const notas = SB.store.notas().filter((n) => n.projeto === p.id && !n.arquivada);
    const pendencias = notas.filter((n) => n.tipo === "pendencia" && n.status !== "feita");
    const decisoes = notas.filter((n) => n.tipo === "decisao");
    const recentes = notas
      .filter((n) => n.tipo !== "pendencia" && n.tipo !== "decisao")
      .sort((a, b) => b.atualizadaEm.localeCompare(a.atualizadaEm))
      .slice(0, 6);

    SB.ui.montar(
      main,
      SB.el(
        "header",
        { class: "cabeca-tela" },
        SB.el("p", { class: "meta" }, SB.el("a", { href: "#/inicio", text: "‹ Início" })),
        SB.el("h1", { class: "titulo-projeto" }, SB.ui.ponto(p.id), p.nome),
        SB.el("p", { class: "descricao", text: p.descricao }),
        SB.el("div", { class: "acoes" }, SB.ui.botao("Capturar neste projeto", () => SB.captura.abrir({ projeto: p.id }), "btn-primario"))
      ),
      SB.ui.secao(
        "pp-pend",
        "Pendências",
        pendencias.length
          ? SB.el("ul", { class: "lista-pend" }, pendencias.map((x) => SB.ui.linhaPendencia(x)))
          : SB.ui.vazio("Nenhuma pendência neste projeto ainda.")
      ),
      SB.ui.secao(
        "pp-dec",
        "Decisões",
        decisoes.length ? SB.el("ul", { class: "lista-cards" }, decisoes.map((d) => SB.ui.cartaoDecisao(d))) : SB.ui.vazio("Nenhuma decisão registrada aqui.")
      ),
      SB.ui.secao(
        "pp-notas",
        "Notas recentes",
        recentes.length ? SB.el("ul", { class: "lista-cards" }, recentes.map((n) => SB.ui.cartaoNota(n))) : SB.ui.vazio("Nenhuma nota neste projeto ainda.", SB.ui.botao("Capturar neste projeto", () => SB.captura.abrir({ projeto: p.id })))
      ),
      SB.ui.secao("pp-grafo", "Conexões do projeto", SB.el("div", { id: "mini-projeto", class: "mini-grafo" }))
    );
    if (SB.grafo?.miniatura) SB.grafo.miniatura(document.getElementById("mini-projeto"), { projeto: p.id });
  };
})();
