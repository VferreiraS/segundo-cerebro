/*
 * Abertura (v4.1): tela de entrada no padrão do vídeo @buzzep.ia, sem login
 * inventado — este painel não tem conta, então os princípios viram:
 * 1) sem abas Entrar/Cadastrar: uma entrada só;
 * 2) ação principal primeiro (continuar onde parou), secundária embaixo;
 * 3) nada de campo de e-mail: tudo vira botão que funciona de verdade;
 * 4) menos texto, sem caixa branca genérica;
 * 5) arte full-bleed animada (rede de pontos, identidade do painel);
 * 6) rodapé com Privacidade e Termos (texto honesto, em diálogo);
 * 7) etiqueta "Último uso" guardada só neste aparelho (localStorage).
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;
  const el = SB.el;

  const CHAVE_ULTIMO_USO = "sb:ultimo-uso:v1";
  const ROTULOS = {
    inicio: "Início",
    busca: "Buscar",
    notas: "Notas",
    captura: "Inbox",
    grafo: "Grafo",
    pendencias: "Pendências",
    decisoes: "Decisões",
    memoria: "Memória",
    diario: "Diário",
    config: "Configurações"
  };

  function lerUltimoUso() {
    try {
      const bruto = JSON.parse(localStorage.getItem(CHAVE_ULTIMO_USO) || "null");
      if (!bruto || typeof bruto !== "object") return null;
      const rota = ROTULOS[bruto.rota] ? bruto.rota : null;
      const em = typeof bruto.em === "string" && !Number.isNaN(Date.parse(bruto.em)) ? bruto.em : null;
      const visitaEm =
        typeof bruto.visitaEm === "string" && !Number.isNaN(Date.parse(bruto.visitaEm)) ? bruto.visitaEm : null;
      if (!rota && !visitaEm) return null;
      return { rota, rotulo: rota ? ROTULOS[rota] : null, em, visitaEm };
    } catch {
      return null;
    }
  }

  /** Registra a seção usada, só neste aparelho. Início não apaga a última seção. */
  function registrarUso(rota) {
    try {
      const anterior = lerUltimoUso();
      const agora = new Date().toISOString();
      const registro = {
        rota: ROTULOS[rota] && rota !== "inicio" ? rota : anterior?.rota || null,
        em: ROTULOS[rota] && rota !== "inicio" ? agora : anterior?.em || null,
        visitaEm: agora
      };
      localStorage.setItem(CHAVE_ULTIMO_USO, JSON.stringify(registro));
    } catch {
      /* sem espaço/permissão: a abertura segue sem etiqueta */
    }
  }

  const LEGAL = {
    privacidade: {
      titulo: "Privacidade",
      paragrafos: [
        "Este painel não tem conta, login nem senha. Suas notas, memórias, decisões e capturas ficam guardadas só neste aparelho, no armazenamento do navegador — nada disso é enviado para servidor nenhum.",
        "A única leitura de rede é o feed público de atividades da equipe (atividades.json): ele traz só nome genérico do projeto, etapa resumida, percentual e horário. Nenhuma memória privada entra nesse feed nem neste site.",
        "A etiqueta “Último uso” também fica só aqui: ela guarda a última seção que você abriu e quando, para o botão de entrada continuar de onde você parou. Limpar os dados do site no navegador apaga tudo deste aparelho, inclusive ela — por isso o painel tem exportação de backup em Configurações.",
        "A página é hospedada no GitHub Pages, que, como hospedeiro, pode registrar dados técnicos de acesso (como IP e navegador). Não há rastreadores, cookies de publicidade nem analytics neste painel.",
        "Texto informativo de privacidade — revisão jurídica pendente."
      ]
    },
    termos: {
      titulo: "Termos de uso",
      paragrafos: [
        "O Segundo Cérebro é gratuito e oferecido como está, sem garantia de funcionamento contínuo. Ele é um painel pessoal: o conteúdo que você guarda é seu, e o backup dele também é responsabilidade sua (exporte de vez em quando em Configurações).",
        "Os exemplos da primeira abertura são fictícios e estão marcados como exemplo; dá para apagá-los com um botão. A vitrine de projetos só mostra links públicos — cada projeto tem suas próprias regras.",
        "Não guarde aqui senhas nem segredos: o painel foi feito para ideias, decisões e memória do dia a dia, não para cofre.",
        "Texto informativo de termos — revisão jurídica pendente."
      ]
    }
  };

  function abrirLegal(tipo) {
    const conteudo = LEGAL[tipo] || LEGAL.privacidade;
    const dlg = document.getElementById("dlg-geral");
    if (!dlg) return;
    dlg.replaceChildren(
      el(
        "div",
        { class: "captura-form legal" },
        el("h2", { class: "dlg-titulo", text: conteudo.titulo }),
        conteudo.paragrafos.map((texto) => el("p", { text: texto })),
        el(
          "div",
          { class: "acoes-dlg" },
          el("button", { type: "button", class: "btn btn-primario", text: "Entendi", onclick: () => dlg.close() })
        )
      )
    );
    dlg.showModal();
    dlg.querySelector("button")?.focus();
  }

  /** Rede de pontos animada (identidade do painel). Para fora da tela e com movimento reduzido. */
  function animarRede(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let pontos = [];
    let largura = 0;
    let altura = 0;
    let raf = 0;
    let visivel = true;

    function dimensionar() {
      const caixa = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      largura = Math.max(1, caixa.width);
      altura = Math.max(1, caixa.height);
      canvas.width = Math.round(largura * dpr);
      canvas.height = Math.round(altura * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const quantos = Math.max(18, Math.min(58, Math.round((largura * altura) / 17000)));
      pontos = Array.from({ length: quantos }, (_, i) => ({
        x: ((i * 137.5) % 100) / 100,
        y: ((i * 89.3) % 100) / 100,
        vx: (((i * 29) % 10) - 5) / 9000,
        vy: (((i * 41) % 10) - 5) / 9000,
        r: 1.4 + ((i * 7) % 3) * 0.7,
        dourado: i % 5 === 0
      }));
    }

    function desenhar() {
      ctx.clearRect(0, 0, largura, altura);
      for (const p of pontos) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > 1) p.vx *= -1;
        if (p.y < 0 || p.y > 1) p.vy *= -1;
        p.x = Math.min(1, Math.max(0, p.x));
        p.y = Math.min(1, Math.max(0, p.y));
      }
      ctx.lineWidth = 1;
      for (let i = 0; i < pontos.length; i += 1) {
        for (let j = i + 1; j < pontos.length; j += 1) {
          const dx = (pontos[i].x - pontos[j].x) * largura;
          const dy = (pontos[i].y - pontos[j].y) * altura;
          const dist = Math.hypot(dx, dy);
          if (dist > 150) continue;
          ctx.strokeStyle = `rgba(127, 180, 232, ${0.32 * (1 - dist / 150)})`;
          ctx.beginPath();
          ctx.moveTo(pontos[i].x * largura, pontos[i].y * altura);
          ctx.lineTo(pontos[j].x * largura, pontos[j].y * altura);
          ctx.stroke();
        }
      }
      for (const p of pontos) {
        ctx.fillStyle = p.dourado ? "rgba(232, 179, 75, 0.95)" : "rgba(237, 241, 247, 0.8)";
        ctx.beginPath();
        ctx.arc(p.x * largura, p.y * altura, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function passo() {
      if (!canvas.isConnected) return;
      desenhar();
      if (visivel && !reduzido) raf = requestAnimationFrame(passo);
    }

    dimensionar();
    desenhar();
    if (reduzido) return;
    const observador = new IntersectionObserver((entradas) => {
      visivel = entradas.some((e) => e.isIntersecting);
      cancelAnimationFrame(raf);
      if (visivel && canvas.isConnected) raf = requestAnimationFrame(passo);
    });
    observador.observe(canvas);
    raf = requestAnimationFrame(passo);
  }

  /**
   * Hero de abertura do Início. `aoEntrar` rola até o painel;
   * `aoCapturar` abre a captura de verdade. Sem botão falso.
   */
  function montarAbertura({ saudacao, dataLonga, contexto, aoEntrar, aoCapturar }) {
    const ultimo = lerUltimoUso();
    const canvas = el("canvas", { class: "abertura-arte", "aria-hidden": "true" });
    const destino = ultimo?.rota && ultimo.rota !== "inicio" ? ultimo.rota : null;
    const rotuloPrincipal = destino ? `Continuar em ${ultimo.rotulo}` : "Entrar no painel";
    const etiqueta = destino
      ? `Último uso: ${ultimo.rotulo}${ultimo.em ? ` · ${SB.tempoRelativo(ultimo.em)}` : ""}`
      : ultimo?.visitaEm
        ? `Último uso: ${SB.tempoRelativo(ultimo.visitaEm)}`
        : null;

    const botaoPrincipal = el(
      "button",
      {
        type: "button",
        class: "abertura-cta abertura-cta-principal",
        dataset: { testid: "abertura-entrar" },
        onclick: () => {
          if (destino) window.location.hash = `#/${destino}`;
          else aoEntrar();
        }
      },
      el("span", { text: rotuloPrincipal }),
      etiqueta ? el("span", { class: "abertura-etiqueta", dataset: { testid: "ultimo-uso" }, text: etiqueta }) : null
    );

    const secao = el(
      "section",
      { class: "abertura", "aria-labelledby": "abertura-titulo", dataset: { testid: "abertura" } },
      canvas,
      el("div", { class: "abertura-veu", "aria-hidden": "true" }),
      el(
        "div",
        { class: "abertura-conteudo" },
        el("p", { class: "abertura-marca", text: "Segundo Cérebro" }),
        el("h1", { id: "abertura-titulo", class: "abertura-titulo", text: saudacao }),
        el("p", { class: "abertura-sub", text: `${dataLonga.charAt(0).toUpperCase()}${dataLonga.slice(1)} · ${contexto}` }),
        el(
          "div",
          { class: "abertura-acoes" },
          botaoPrincipal,
          el("button", {
            type: "button",
            class: "abertura-cta abertura-cta-secundario",
            text: "Capturar uma ideia",
            onclick: aoCapturar
          })
        ),
        el(
          "footer",
          { class: "abertura-rodape" },
          el("span", { text: "Sem conta · neste aparelho" }),
          el("button", { type: "button", class: "abertura-link", text: "Privacidade", onclick: () => abrirLegal("privacidade") }),
          el("span", { "aria-hidden": "true", text: "·" }),
          el("button", { type: "button", class: "abertura-link", text: "Termos", onclick: () => abrirLegal("termos") })
        )
      )
    );
    requestAnimationFrame(() => animarRede(canvas));
    return secao;
  }

  SB.abertura = { montarAbertura, registrarUso, lerUltimoUso, abrirLegal };
})();
