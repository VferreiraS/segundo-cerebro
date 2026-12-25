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


  const inicioSessao = Date.now();
  let timerRelogio = null;

  function nomeAgente(id) {
    return SB.agentes?.AGENTES.find((a) => a.id === id)?.nome || id.toUpperCase();
  }

  function cartaoAgente(agente) {
    return SB.el(
      "li",
      { class: "agente-cartao", dataset: { agente: agente.id, status: "online", testid: "agente" } },
      SB.el("span", { class: "agente-ponto", "aria-hidden": "true" }),
      SB.el("span", { class: "agente-nome", text: agente.nome }),
      SB.el("span", { class: "agente-papel", text: agente.papel }),
      SB.el("span", { class: "agente-status mono", text: "online" })
    );
  }

  function graficoEvolucao() {
    const serie = SB.agentes.evolucao(14);
    const max = Math.max(1, ...serie.map((d) => d.valor));
    const largura = 320;
    const altura = 90;
    const pontos = serie
      .map((d, i) => `${(i / (serie.length - 1)) * largura},${altura - 8 - (d.valor / max) * (altura - 20)}`)
      .join(" ");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
    svg.setAttribute("class", "grafico-evolucao");
    svg.setAttribute("role", "img");
    svg.setAttribute(
      "aria-label",
      `Evolução da memória em 14 dias: ${serie.map((d) => `${SB.fmtDia(d.dia)}: ${d.valor}`).join("; ")}`
    );
    const area = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    area.setAttribute("points", `0,${altura} ${pontos} ${largura},${altura}`);
    area.setAttribute("class", "grafico-area");
    const linha = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    linha.setAttribute("points", pontos);
    linha.setAttribute("class", "grafico-linha");
    svg.append(area, linha);
    return svg;
  }

  function itemRegistro(r) {
    return SB.el(
      "li",
      { class: "log-item", dataset: { testid: "log-item", agente: r.agente, acao: r.acao } },
      SB.el("span", { class: "log-hora mono", text: SB.fmtHora(r.em) }),
      SB.el(
        "span",
        { class: "log-corpo" },
        SB.el("strong", { text: `${nomeAgente(r.agente)} ${r.acao}` }),
        r.alvoTitulo ? SB.el("span", { class: "log-alvo", text: ` — ${r.alvoTitulo}` }) : null,
        SB.el("span", { class: "log-motivo", text: `Motivo: ${r.motivo || "registrado pela equipe"}` })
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
    const resultadoCaptura = SB.el("div", { id: "cap-resultado", class: "cap-resultado", role: "status" });
    let processando = false;
    const enviar = async () => {
      if (processando) return;
      if (!campo.value.trim()) {
        aviso.textContent = "Escreva algo antes de guardar.";
        return;
      }
      processando = true;
      botaoGuardar.disabled = true;
      aviso.textContent = "Equipe processando…";
      resultadoCaptura.replaceChildren();
      const texto = campo.value;
      const r = await SB.agentes.processar(texto, { aoEtapa: marcarEtapa });
      processando = false;
      botaoGuardar.disabled = false;
      if (!r) {
        aviso.textContent = "Escreva algo antes de guardar.";
        return;
      }
      campo.value = "";
      aviso.textContent = "Na inbox ✓";
      const c = r.classificacao;
      resultadoCaptura.append(
        SB.el("p", {
          class: "cap-classificacao",
          dataset: { testid: "classif-selo", tipo: c.tipoMemoria || c.tipoNota },
          text: r.duplicada
            ? `Parece repetida — já lembrava disso, reforcei “${r.duplicada.titulo}”.`
            : `Classificado como ${c.tipoMemoria || c.tipoNota}${c.tags.length ? ` · tags: ${c.tags.join(", ")}` : ""}${c.prazo ? ` · prazo ${SB.fmtDia(c.prazo)}` : ""}. Motivo: ${c.motivo}.`
        }),
        r.conexoes.length
          ? SB.el("p", { class: "meta", text: `Conectado a: ${r.conexoes.map((x) => x.titulo).join(" · ")}` })
          : null
      );
      atualizarPainel();
      campo.focus();
    };
    const botaoGuardar = SB.el("button", { type: "button", class: "btn btn-primario", text: "Guardar", onclick: enviar });

    // Voz opcional: só com toque e aviso — o navegador pode processar o áudio fora do aparelho.
    const Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;
    const botaoVoz = Reconhecimento
      ? SB.el("button", {
          type: "button",
          class: "btn",
          text: "Falar",
          onclick: () => {
            if (!window.confirm("A voz usa o reconhecimento do navegador, que pode processar o áudio fora deste aparelho. Continuar?")) return;
            const rec = new Reconhecimento();
            rec.lang = "pt-BR";
            rec.interimResults = false;
            aviso.textContent = "Ouvindo… fale agora.";
            rec.onresult = (ev) => {
              campo.value = ev.results[0][0].transcript;
              aviso.textContent = "Ouvi. Confira o texto e toque em Guardar.";
              campo.focus();
            };
            rec.onerror = () => {
              aviso.textContent = "Não consegui ouvir. Pode digitar normalmente.";
            };
            rec.start();
          }
        })
      : null;
    campo.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !ev.shiftKey) {
        ev.preventDefault();
        enviar();
      }
    });


    // ---------- Dashboard v3 estilo Astra: agentes, LIVE FLOW, métricas, log ----------
    const metricasEl = SB.el("div", { class: "metricas-grade", id: "metricas" });
    const agentesEl = SB.el("ul", { class: "agentes-grade", "aria-label": "Equipe de agentes" }, SB.agentes.AGENTES.map(cartaoAgente));
    const fluxoEl = SB.el(
      "ol",
      { class: "live-flow", id: "live-flow", dataset: { testid: "live-flow" }, "aria-label": "Fluxo ao vivo", "aria-live": "polite" },
      SB.agentes.ETAPAS.map((e) =>
        SB.el(
          "li",
          { class: "live-etapa", dataset: { testid: "live-etapa", etapa: e.id, agente: e.agente, status: "pendente" } },
          SB.el("span", { class: "live-nome mono", text: e.rotulo }),
          SB.el("span", { class: "live-detalhe", text: "aguardando" })
        )
      )
    );
    const logEl = SB.el("ol", { class: "log-lista", id: "log-lista", dataset: { testid: "log-lista" }, "aria-label": "Registro de ações com motivo" });
    const resumoEl = SB.el("p", { class: "resumo-dia", id: "resumo-dia" });
    const revisaoEl = SB.el("div", { id: "revisao-fila" });
    const relogioEl = SB.el("span", { class: "mono", id: "relogio-sessao", text: "--:--:--" });

    function marcarEtapa(etapaId, status, detalhe) {
      const etapa = fluxoEl.querySelector(`[data-etapa="${etapaId}"]`);
      if (etapa) {
        etapa.dataset.status = status;
        etapa.querySelector(".live-detalhe").textContent = detalhe || status;
      }
      const agenteId = SB.agentes.ETAPAS.find((e) => e.id === etapaId)?.agente;
      for (const cartao of agentesEl.querySelectorAll("[data-agente]")) {
        const ativo = cartao.dataset.agente === agenteId && status === "rodando";
        cartao.dataset.status = ativo ? "trabalhando" : "online";
        cartao.querySelector(".agente-status").textContent = ativo ? "trabalhando…" : "online";
      }
    }

    function atualizarPainel() {
      const m = SB.agentes.metricas();
      const cartoes = [
        ["Memórias", String(m.memorias)],
        ["Notas", String(m.notas)],
        ["Conexões", String(m.conexoes)],
        ["Revisões hoje", String(m.revisoesHoje)],
        ["Força média", m.memorias ? `${m.forcaMedia.toFixed(1)}/5` : "—"],
        ["Para revisar", String(m.fila)]
      ];
      metricasEl.replaceChildren(
        ...cartoes.map(([rotulo, valor]) =>
          SB.el("div", { class: "metrica" }, SB.el("span", { class: "metrica-valor mono", text: valor }), SB.el("span", { class: "metrica-rotulo", text: rotulo }))
        )
      );
      resumoEl.textContent = `Resumo da sessão: ${SB.agentes.resumoDia()}.`;
      const registro = SB.store.registro().slice(-12).reverse();
      logEl.replaceChildren(
        ...(registro.length
          ? registro.map(itemRegistro)
          : [SB.el("li", { class: "log-item" }, SB.el("span", { class: "log-motivo", text: "Nenhuma ação ainda. Capture algo e a equipe registra o motivo aqui." }))])
      );
      const fila = SB.agentes.filaRevisao();
      revisaoEl.replaceChildren();
      if (!fila.length) {
        revisaoEl.append(SB.el("p", { class: "meta", text: "Nenhuma memória pedindo revisão agora." }));
      } else {
        const { memoria, forca } = fila[0];
        revisaoEl.append(
          SB.el(
            "div",
            { class: "revisao-item", dataset: { testid: "revisao-item", memoriaId: memoria.id, forca: String(forca.nivel) } },
            SB.el("p", { class: "revisao-pergunta", text: `Você ainda lembra disto? Força ${forca.nivel}/5 (${forca.rotulo}).` }),
            SB.el("p", { class: "revisao-afirmacao", text: memoria.afirmacao }),
            SB.el(
              "div",
              { class: "acoes" },
              SB.el("button", {
                type: "button",
                class: "btn btn-primario",
                text: "Lembrei",
                onclick: () => {
                  SB.agentes.revisar(memoria.id, true);
                  atualizarPainel();
                }
              }),
              SB.el("button", {
                type: "button",
                class: "btn",
                text: "Esqueci",
                onclick: () => {
                  SB.agentes.revisar(memoria.id, false);
                  atualizarPainel();
                }
              }),
              SB.el("span", { class: "meta", text: `${fila.length} na fila de revisão` })
            )
          )
        );
      }
    }

    // Perguntar ao cérebro, com fontes.
    const campoPergunta = SB.el("input", {
      id: "pergunta-cerebro",
      type: "search",
      "aria-label": "Perguntar ao cérebro",
      placeholder: "Pergunte: o que eu decidi sobre…?"
    });
    const respostaEl = SB.el("div", { id: "pergunta-resposta", class: "pergunta-resposta", role: "status" });
    const perguntar = () => {
      const pergunta = campoPergunta.value.trim();
      respostaEl.replaceChildren();
      if (!pergunta) {
        respostaEl.append(SB.el("p", { class: "meta", text: "Escreva uma pergunta primeiro." }));
        return;
      }
      const r = SB.agentes.perguntar(pergunta);
      if (!r.resultados.length) {
        respostaEl.append(SB.el("p", { text: "Não lembro disso ainda. Nada inventado: só respondo com o que está guardado aqui." }));
      } else {
        respostaEl.append(
          SB.el("p", { class: "meta", text: `Pelo que está guardado neste aparelho (${r.resultados.length} fonte(s)):` }),
          SB.el(
            "ol",
            { class: "fontes-lista" },
            r.resultados.map((res, i) => {
              const href = res.item.tipo === "nota" ? `#/nota/${encodeURIComponent(res.item.id)}` : "#/memoria";
              return SB.el(
                "li",
                { class: "fonte-item", dataset: { testid: "fonte-citada" } },
                SB.el("a", { href, text: `[${i + 1}] ${res.item.titulo}` }),
                res.trecho ? SB.el("span", { class: "trecho", text: res.trecho }) : null,
                SB.el("span", {
                  class: "meta",
                  text: `Fonte: ${res.item.tipo === "memoria" ? "memória" : "nota"} guardada aqui${res.viaGrafo ? ` · ligada a “${res.viaGrafo}”` : ""}`
                })
              );
            })
          )
        );
      }
      atualizarPainel();
    };
    campoPergunta.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        perguntar();
      }
    });

    const dashboard = SB.el(
      "section",
      { class: "dashboard", "aria-labelledby": "dash-titulo" },
      SB.el(
        "div",
        { class: "dash-topo" },
        SB.el("h2", { id: "dash-titulo", class: "dash-titulo" }, SB.el("span", { class: "dash-ponto", "aria-hidden": "true" }), "6 agentes online"),
        SB.el("p", { class: "meta dash-sessao" }, "Sessão ", relogioEl, " · inteligência local, sem nuvem")
      ),
      metricasEl,
      SB.el(
        "div",
        { class: "dash-grade" },
        SB.el("div", { class: "dash-cartao" }, SB.el("h3", { class: "h-grupo", text: "Equipe" }), agentesEl),
        SB.el(
          "div",
          { class: "dash-cartao" },
          SB.el("h3", { class: "h-grupo", text: "Fluxo ao vivo" }),
          fluxoEl,
          SB.el("h3", { class: "h-grupo", text: "Evolução da memória" }),
          graficoEvolucao()
        )
      ),
      SB.el(
        "div",
        { class: "dash-cartao" },
        SB.el("h3", { class: "h-grupo", text: "Perguntar ao cérebro" }),
        SB.el(
          "div",
          { class: "linha-busca" },
          campoPergunta,
          SB.el("button", { type: "button", class: "btn btn-primario", text: "Perguntar ao cérebro", onclick: perguntar })
        ),
        respostaEl
      ),
      SB.el("div", { class: "dash-cartao" }, SB.el("h3", { class: "h-grupo", text: "Revisão espaçada" }), revisaoEl),
      SB.el(
        "div",
        { class: "dash-cartao" },
        SB.el("h3", { class: "h-grupo", text: "Registro — cada ação com motivo" }),
        resumoEl,
        logEl
      ),
      SB.el("p", { class: "meta aviso-local", text: "Tudo neste aparelho: sem conta, sem servidor, sem API paga. A inteligência é local e determinística." })
    );


    const projetosVitrine = [
      ["StoK", "v200 · checkout em breve", "Estoque para lojas, com inventário e conferência.", "https://vferreiras.github.io/ESTOQUE-G/"],
      ["KasKo", "piloto por convite", "Retornáveis e comodatos para distribuidoras.", "https://vferreiras.github.io/Kasko/landing/"],
      ["Galeria Lenara", "v88 · privado do casal", "Álbum privado com poesias, Natal, AMOLED e buquê de pontinhos.", "https://galeria-lenara.vercel.app/app/"],
      ["Aurora Player", "v3.1.1 · offline", "Player com biblioteca no aparelho e músicas licenciadas.", "https://vferreiras.github.io/player-musica/"],
      ["Fato Gerado", "vídeos de curiosidades", "Canal de vídeos curtos feitos com IA, com direitos conferidos.", "https://www.youtube.com/@fatogerado"],
      ["New Life Filinto", "demonstração não oficial", "Landing de demonstração para academia de bairro, sem vínculo oficial.", "https://vferreiras.github.io/newlife-academia/"],
      ["Orvalho — Mirante Sunset", "página-conceito", "Pôr do sol animado, line-up e ingressos pelos canais oficiais.", "https://vferreiras.github.io/orvalho-mirante-sunset/"]
    ];
    const vitrine = SB.el(
      "section",
      { class: "bloco vitrine", "aria-labelledby": "vitrine-titulo", dataset: { testid: "vitrine" } },
      SB.el("h2", { id: "vitrine-titulo", class: "h-grupo", text: "Vitrine — conectado de verdade" }),
      SB.el("p", {
        class: "vitrine-ponte",
        text: "Este site público é a vitrine e o painel local. A conexão de verdade com o JÚNIOR e a equipe de montagem mora no espaço “Segundo Cérebro — Vitrine”, dentro do app Muse: lá você manda a demanda, a equipe executa e responde no próprio espaço. Aqui não entra memória privada."
      }),
      SB.el(
        "p",
        { class: "meta" },
        "JÚNIOR (Coronel) coordena · Capitão e os 20 agentes criam · equipe de montagem integra, testa, publica e verifica ao vivo · Fiscal (Major) cobra as regras."
      ),
      SB.el(
        "ul",
        { class: "vitrine-grade" },
        projetosVitrine.map(([nome, status, descricao, href]) =>
          SB.el(
            "li",
            null,
            SB.el(
              "a",
              { class: "vitrine-cartao", href, target: "_blank", rel: "noopener noreferrer", dataset: { testid: "vitrine-projeto" } },
              SB.el("span", { class: "vitrine-nome", text: nome }),
              SB.el("span", { class: "vitrine-status", text: status }),
              SB.el("span", { class: "trecho", text: descricao })
            )
          )
        )
      ),
      SB.el("p", {
        class: "meta",
        text: "Entregas recentes públicas: Galeria v88, Orvalho com pôr do sol animado, Aurora v3.1.1 e New Life em demonstração. Demandas e respostas ficam no espaço do app, sem expor dado privado aqui."
      })
    );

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
      dashboard,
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
        SB.el("div", { class: "linha-busca" }, campo, botaoVoz, botaoGuardar),
        aviso,
        resultadoCaptura
      ),
      vitrine,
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
    atualizarPainel();
    if (timerRelogio) clearInterval(timerRelogio);
    const tick = () => {
      const elRelogio = document.getElementById("relogio-sessao");
      if (!elRelogio) {
        clearInterval(timerRelogio);
        return;
      }
      const seg = Math.floor((Date.now() - inicioSessao) / 1000);
      const hh = String(Math.floor(seg / 3600)).padStart(2, "0");
      const mm = String(Math.floor((seg % 3600) / 60)).padStart(2, "0");
      const ss = String(seg % 60).padStart(2, "0");
      elRelogio.textContent = `${hh}:${mm}:${ss}`;
    };
    tick();
    timerRelogio = setInterval(tick, 1000);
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
