/*
 * Equipe de agentes locais do Segundo Cérebro v3.
 * Inteligência determinística no aparelho: regras pt-BR, similaridade de
 * palavras e a memória viva existente. Nenhuma chamada de rede, nenhuma API.
 * Texto capturado é HOSTIL: aqui ele só vira dado; a exibição usa textContent.
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;

  const AGENTES = [
    { id: "capturador", nome: "CAPTURADOR", papel: "Recebe texto, link ou voz e guarda sem perder nada" },
    { id: "classificador", nome: "CLASSIFICADOR", papel: "Descobre tipo, tags, pessoas, projetos e datas" },
    { id: "conector", nome: "CONECTOR", papel: "Liga com o que já existe e evita duplicar" },
    { id: "revisor", nome: "REVISOR", papel: "Traz de volta o que está enfraquecendo" },
    { id: "registrador", nome: "REGISTRADOR", papel: "Anota cada ação com o motivo" },
    { id: "resumidor", nome: "RESUMIDOR", papel: "Resume o dia e a sessão" }
  ];

  const ETAPAS = [
    { id: "capturar", rotulo: "CAPTURAR", agente: "capturador" },
    { id: "classificar", rotulo: "CLASSIFICAR", agente: "classificador" },
    { id: "conectar", rotulo: "CONECTAR", agente: "conector" },
    { id: "revisar", rotulo: "REVISAR", agente: "revisor" },
    { id: "registrar", rotulo: "REGISTRAR", agente: "registrador" }
  ];

  const PARADAS = new Set([
    "que", "para", "pra", "com", "uma", "uns", "umas", "dos", "das", "nos", "nas", "pelo", "pela", "foi", "ser",
    "sou", "tem", "ter", "mas", "sao", "meu", "minha", "meus", "minhas", "isso", "esta", "este", "sobre", "como",
    "quando", "onde", "qual", "quais", "muito", "mais", "tambem", "depois", "antes", "hoje", "amanha"
  ]);

  const TEMAS = [
    ["estoque", ["estoque", "almoxarifado", "inventario", "deposito", "conferencia", "expedicao"]],
    ["trabalho", ["trabalho", "emprego", "vaga", "curriculo", "entrevista", "empresa", "salario"]],
    ["dinheiro", ["dinheiro", "preco", "valor", "custo", "pagar", "pagamento", "boleto", "pix", "venda", "vendas"]],
    ["familia", ["familia", "mae", "pai", "filho", "filha", "namorada", "namorado", "casal"]],
    ["saude", ["saude", "medico", "remedio", "treino", "academia", "dieta", "sono"]],
    ["estudo", ["estudo", "curso", "aula", "livro", "aprender", "prova"]],
    ["casa", ["casa", "aluguel", "mudanca", "reforma", "mercado"]],
    ["viagem", ["viagem", "viajar", "hotel", "passagem", "praia", "ferias"]],
    ["tecnologia", ["celular", "computador", "site", "app", "codigo", "internet", "sistema"]],
    ["musica", ["musica", "show", "violao", "playlist"]],
    ["comida", ["comida", "receita", "restaurante", "almoco", "jantar", "cafe"]]
  ];

  const palavras = (texto) =>
    SB.norm(texto || "")
      .split(/[^a-z0-9]+/)
      .filter((p) => p.length >= 3 && !PARADAS.has(p));

  const conjunto = (texto) => new Set(palavras(texto));

  function similaridade(a, b) {
    const A = conjunto(a);
    const B = conjunto(b);
    if (!A.size || !B.size) return 0;
    let comuns = 0;
    for (const p of A) if (B.has(p)) comuns += 1;
    const jaccard = comuns / (A.size + B.size - comuns);
    const contencao = comuns / Math.min(A.size, B.size);
    return Math.max(jaccard, contencao * 0.92);
  }

  function entidadesDe(texto) {
    const achadas = new Set();
    for (const m of String(texto || "").matchAll(/#([\p{L}\p{N}_-]{2,30})/gu)) achadas.add(m[1].toLowerCase());
    for (const m of String(texto || "").matchAll(/@([\p{L}\p{N}._-]{2,30})/gu)) achadas.add(m[1].toLowerCase());
    // Nomes próprios no meio da frase (não no começo, onde tudo é maiúscula).
    for (const m of String(texto || "").matchAll(/(?<=[\s,;:])(\p{Lu}\p{Ll}{2,}(?:\s+\p{Lu}\p{Ll}{2,})?)/gu)) {
      const nome = m[1].trim();
      if (!/^(Hoje|Amanhã|Depois|Segunda|Terça|Quarta|Quinta|Sexta|Sábado|Domingo)$/.test(nome)) achadas.add(nome);
    }
    return [...achadas].slice(0, 8);
  }

  function dataDe(texto) {
    const norm = SB.norm(texto);
    const detectado = SB.captura?.detectar(texto);
    if (detectado?.sugestao?.length) return detectado.sugestao[0];
    if (/\bamanha\b/.test(norm)) return SB.somarDias(null, 1);
    if (/\bhoje\b/.test(norm)) return SB.hoje();
    if (/semana que vem|proxima semana/.test(norm)) return SB.somarDias(null, 7);
    const dias = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
    for (const [nome, alvo] of Object.entries(dias)) {
      if (new RegExp(`\\b${nome}\\b`).test(norm)) {
        const hoje = new Date();
        let delta = (alvo - hoje.getDay() + 7) % 7;
        if (delta === 0) delta = 7;
        return SB.somarDias(null, delta);
      }
    }
    return "";
  }

  function projetoDe(texto) {
    const norm = ` ${SB.norm(texto).replace(/[^a-z0-9]+/g, " ")} `;
    for (const p of SB.store.projetos()) {
      const nome = SB.norm(p.nome).replace(/[^a-z0-9]+/g, " ").trim();
      const id = SB.norm(p.id).replace(/-/g, " ");
      if ((nome && norm.includes(` ${nome} `)) || (id && norm.includes(` ${id} `))) return p.id;
    }
    return "";
  }

  /** Classificação determinística: tipo da nota, tipo de memória, tags, entidades, projeto e data. */
  function classificar(textoBruto) {
    const texto = SB.limpar(String(textoBruto || ""), 200000).trim();
    const norm = SB.norm(texto);
    const detectado = SB.captura?.detectar(texto) || { tipo: "captura", sugestao: [] };
    const prazo = dataDe(texto);
    const entidades = entidadesDe(texto);
    const projeto = projetoDe(texto);

    let tipoNota = detectado.tipo;
    let tipoMemoria = null;
    let motivo = "texto livre guardado como captura para organizar depois";

    if (tipoNota === "link") {
      motivo = "é um endereço sozinho, então virou link";
    } else if (/\b(decidi|escolhi|fica decidido|vou usar|a partir de agora|nao vou mais)\b/.test(norm)) {
      tipoNota = "decisao";
      tipoMemoria = "decisao";
      motivo = "tem linguagem de decisão (“decidi/escolhi/vou usar”)";
    } else if (/\b(preciso|tenho que|lembrar de|nao esquecer|comprar|pagar|ligar para|enviar|mandar|fazer|resolver|marcar|agendar)\b/.test(norm) || prazo) {
      tipoNota = "pendencia";
      motivo = prazo ? "tem ação ou data, então virou pendência com prazo" : "tem verbo de ação, então virou pendência";
    } else if (/\b(prefiro|gosto de|nao gosto|odeio|amo|adoro|meu favorito|minha favorita)\b/.test(norm)) {
      tipoNota = "nota";
      tipoMemoria = "preferencia";
      motivo = "fala de gosto/preferência, então também virou memória";
    } else if (/\b(todo dia|toda manha|toda noite|toda semana|todos os dias|sempre as|rotina|habito)\b/.test(norm)) {
      tipoNota = "nota";
      tipoMemoria = "rotina";
      motivo = "descreve repetição/rotina, então também virou memória";
    } else if (entidades.some((e) => /^[A-ZÀ-Ú]/.test(e)) && /\b(gosta|mora|trabalha|faz|aniversario|prefere|adora|odeia)\b/.test(norm)) {
      tipoNota = "pessoa";
      tipoMemoria = "pessoa";
      motivo = "fala de uma pessoa nomeada, então virou nota de pessoa e memória";
    } else if (projeto) {
      tipoNota = "nota";
      tipoMemoria = "projeto";
      motivo = `cita o projeto ${SB.store.nomeProjeto(projeto)}, então foi ligado a ele`;
    } else if (texto.length <= 220 && /\b(e|eh|sao|fica|mora|custa|vale|significa)\b/.test(norm)) {
      tipoNota = "nota";
      tipoMemoria = "fato";
      motivo = "afirmação curta e direta, então também virou memória de fato";
    }

    const tags = new Set();
    for (const [tema, chaves] of TEMAS) {
      if (chaves.some((c) => new RegExp(`\\b${c}`).test(norm))) tags.add(tema);
    }
    for (const e of entidades) if (e.startsWith("#") || !/\s/.test(e)) tags.add(SB.norm(e).replace(/^#/, ""));
    if (projeto) tags.add(projeto);
    if (tipoMemoria) tags.add(tipoMemoria);

    return {
      texto,
      tipoNota,
      tipoMemoria,
      tags: [...tags].filter(Boolean).slice(0, 12),
      entidades,
      projeto,
      prazo,
      horizonte: prazo === SB.hoje() ? "hoje" : prazo ? "semana" : "",
      motivo
    };
  }

  function itensExistentes() {
    const itens = [];
    for (const n of SB.store.notas()) {
      if (n.arquivada || n.substituidaPor) continue;
      itens.push({ id: n.id, tipo: "nota", titulo: n.titulo, texto: `${n.titulo} ${n.corpo}`, tags: n.tags, projeto: n.projeto, nota: n });
    }
    for (const m of SB.store.memoriasAtivas()) {
      itens.push({ id: m.id, tipo: "memoria", titulo: m.afirmacao, texto: `${m.afirmacao} ${m.detalhe}`, tags: m.tags, projeto: m.projeto, memoria: m });
    }
    return itens;
  }

  /** Duplicada provável e conexões sugeridas, por similaridade local. */
  function conectar(classificacao) {
    const pontuados = itensExistentes()
      .map((item) => {
        let score = similaridade(classificacao.texto, item.texto);
        const tagsComuns = classificacao.tags.filter((t) => item.tags.includes(t)).length;
        score += Math.min(0.18, tagsComuns * 0.06);
        if (classificacao.projeto && item.projeto === classificacao.projeto) score += 0.08;
        return { ...item, score };
      })
      .sort((a, b) => b.score - a.score);
    const duplicada = pontuados.find((i) => i.score >= 0.86) || null;
    const conexoes = pontuados.filter((i) => i !== duplicada && i.score >= 0.28).slice(0, 3);
    return { duplicada, conexoes };
  }

  const espera = (ms) =>
    new Promise((resolve) => {
      const reduzido = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      setTimeout(resolve, reduzido ? 0 : ms);
    });

  /**
   * Pipeline completo de uma captura. aoEtapa(id, status, detalhe) acende o
   * LIVE FLOW e o agente da etapa. Cada ação entra no registro com motivo.
   */
  async function processar(textoBruto, opcoes = {}) {
    const aoEtapa = typeof opcoes.aoEtapa === "function" ? opcoes.aoEtapa : () => {};
    const texto = SB.limpar(String(textoBruto || ""), 200000).trim();
    if (!texto) {
      aoEtapa("capturar", "erro", "nada para guardar");
      return null;
    }

    aoEtapa("capturar", "rodando", "recebendo o texto");
    await espera(240);
    SB.store.registrarAcao({ agente: "capturador", acao: "capturou", motivo: "você jogou um texto/link no cérebro", alvoTitulo: SB.captura.tituloDe(texto, "captura") });
    aoEtapa("capturar", "concluido", "texto recebido");

    aoEtapa("classificar", "rodando", "lendo tipo, tags e datas");
    await espera(300);
    const c = classificar(texto);
    SB.store.registrarAcao({
      agente: "classificador",
      acao: "classificou",
      motivo: c.motivo,
      alvoTitulo: SB.captura.tituloDe(texto, c.tipoNota)
    });
    aoEtapa("classificar", "concluido", `Classificado como ${c.tipoMemoria || c.tipoNota}`);

    aoEtapa("conectar", "rodando", "procurando duplicada e conexões");
    await espera(300);
    const { duplicada, conexoes } = conectar(c);
    let nota = null;
    let memoria = null;

    if (duplicada) {
      if (duplicada.tipo === "memoria") memoria = SB.store.reforcarMemoria(duplicada.id);
      else nota = SB.store.atualizar(duplicada.id, { tags: [...new Set([...duplicada.nota.tags, ...c.tags])] });
      SB.store.registrarAcao({
        agente: "conector",
        acao: "deduplicou",
        motivo: `parece repetida (${Math.round(duplicada.score * 100)}% parecida com “${duplicada.titulo}”), então reforcei a que já existia em vez de duplicar`,
        alvoId: duplicada.id,
        alvoTitulo: duplicada.titulo
      });
      aoEtapa("conectar", "concluido", "Parece repetida — reforcei a existente");
    } else {
      nota = SB.store.criar({
        tipo: c.tipoNota,
        titulo: SB.captura.tituloDe(texto, c.tipoNota),
        corpo: texto,
        projeto: c.projeto,
        tags: c.tags.length ? c.tags : ["inbox"],
        links: conexoes.filter((x) => x.tipo === "nota").map((x) => x.id),
        processada: c.tipoNota !== "captura" && c.tipoNota !== "link",
        prazo: c.prazo,
        horizonte: c.horizonte,
        data: c.tipoNota === "decisao" ? SB.hoje() : "",
        porque: c.tipoNota === "decisao" ? c.motivo : ""
      });
      if (c.tipoMemoria) {
        const criada = SB.store.criarMemoria({
          tipo: c.tipoMemoria,
          afirmacao: SB.trecho(texto.split(/\n/)[0], 220),
          detalhe: texto.length > 220 ? texto : "",
          projeto: c.projeto,
          tags: c.tags,
          links: conexoes.map((x) => x.id),
          fonte: { tipo: "usuario", ref: nota.id }
        });
        memoria = criada?.memoria || null;
      }
      SB.store.registrarAcao({
        agente: "conector",
        acao: "conectou",
        motivo: conexoes.length
          ? `liguei a ${conexoes.length} item(ns) parecido(s): ${conexoes.map((x) => `“${x.titulo}”`).join(", ")}`
          : "não achei nada parecido ainda; ficou como ponto novo no grafo",
        alvoId: nota.id,
        alvoTitulo: nota.titulo
      });
      aoEtapa("conectar", "concluido", conexoes.length ? `${conexoes.length} conexão(ões) criada(s)` : "ponto novo no grafo");
    }

    aoEtapa("revisar", "rodando", "agendando revisão");
    await espera(240);
    const fila = filaRevisao();
    SB.store.registrarAcao({
      agente: "revisor",
      acao: "agendou revisão",
      motivo: memoria
        ? "memória nova entra na revisão espaçada para não enfraquecer"
        : fila.length
          ? `${fila.length} memória(s) esperando revisão`
          : "nenhuma memória fraca esperando agora",
      alvoId: memoria?.id || nota?.id || duplicada?.id || "",
      alvoTitulo: memoria?.afirmacao || nota?.titulo || duplicada?.titulo || ""
    });
    aoEtapa("revisar", "concluido", fila.length ? `${fila.length} para revisar` : "revisão em dia");

    aoEtapa("registrar", "rodando", "gravando o motivo de tudo");
    await espera(200);
    SB.store.registrarAcao({
      agente: "registrador",
      acao: "registrou",
      motivo: "toda ação do cérebro fica anotada com o porquê, para você conferir depois",
      alvoId: nota?.id || memoria?.id || duplicada?.id || "",
      alvoTitulo: nota?.titulo || memoria?.afirmacao || duplicada?.titulo || ""
    });
    SB.store.gravarAgora();
    aoEtapa("registrar", "concluido", "tudo registrado");

    return { classificacao: c, nota, memoria, duplicada, conexoes };
  }

  /** Fila de revisão: vencidas e fracas primeiro. */
  function filaRevisao() {
    const hoje = SB.hoje();
    return SB.store
      .memoriasAtivas()
      .map((m) => ({ memoria: m, forca: SB.memoria.forca(m) }))
      .filter(({ memoria, forca }) => !memoria.fixada && ((memoria.proximaRevisaoEm && memoria.proximaRevisaoEm <= hoje) || forca.nivel <= 2 || !memoria.ultimaRevisaoEm))
      .sort((a, b) => a.forca.nivel - b.forca.nivel || String(a.memoria.proximaRevisaoEm || "").localeCompare(String(b.memoria.proximaRevisaoEm || "")));
  }

  /** Revisão espaçada: lembrou sobe força e espaça; esqueceu desce e volta amanhã. */
  function revisar(id, lembrou) {
    const atualizada = SB.store.revisarMemoria(id, lembrou);
    if (!atualizada) return null;
    SB.store.registrarAcao({
      agente: "revisor",
      acao: lembrou ? "revisão: lembrou" : "revisão: esqueceu",
      motivo: lembrou
        ? `você lembrou, então a força subiu e a próxima revisão foi para ${SB.fmtDia(atualizada.proximaRevisaoEm)}`
        : "você esqueceu, então a força desceu e ela volta amanhã",
      alvoId: atualizada.id,
      alvoTitulo: atualizada.afirmacao
    });
    SB.store.gravarAgora();
    return atualizada;
  }

  /** Perguntar ao cérebro: recall local com fontes clicáveis, sem inventar. */
  function perguntar(pergunta) {
    const r = SB.memoria.recordar(pergunta, { limite: 6 });
    SB.store.registrarAcao({
      agente: "resumidor",
      acao: "respondeu pergunta",
      motivo: r.resultados.length
        ? `achei ${r.resultados.length} fonte(s) guardada(s) neste aparelho`
        : "não achei nada guardado sobre isso; não inventei resposta",
      alvoTitulo: SB.trecho(pergunta, 90)
    });
    return r;
  }

  function metricas() {
    const memorias = SB.store.memoriasAtivas();
    const notas = SB.store.notas().filter((n) => !n.arquivada);
    let conexoes = 0;
    for (const n of notas) conexoes += SB.store.conexoes(n).saida.length;
    for (const m of memorias) conexoes += m.links.length;
    const hoje = SB.hoje();
    const revisoesHoje =
      SB.store.registro().filter((r) => r.acao.startsWith("revisão") && SB.diaDe(r.em) === hoje).length +
      memorias.filter((m) => m.ultimaRevisaoEm && SB.diaDe(m.ultimaRevisaoEm) === hoje).length;
    const forcaMedia = memorias.length
      ? memorias.reduce((soma, m) => soma + SB.memoria.forca(m).nivel, 0) / memorias.length
      : 0;
    return { memorias: memorias.length, notas: notas.length, conexoes, revisoesHoje, forcaMedia, fila: filaRevisao().length };
  }

  /** Evolução dos últimos 14 dias: itens criados + ações registradas por dia. */
  function evolucao(dias = 14) {
    const hoje = SB.hoje();
    const serie = [];
    for (let i = dias - 1; i >= 0; i -= 1) {
      const dia = SB.somarDias(hoje, -i);
      const criados =
        SB.store.notas().filter((n) => SB.diaDe(n.criadaEm) === dia).length +
        SB.store.memorias().filter((m) => SB.diaDe(m.criadaEm) === dia).length;
      const acoes = SB.store.registro().filter((r) => SB.diaDe(r.em) === dia).length;
      serie.push({ dia, valor: criados + acoes, criados, acoes });
    }
    return serie;
  }

  function resumoDia() {
    const hoje = SB.hoje();
    const registroHoje = SB.store.registro().filter((r) => SB.diaDe(r.em) === hoje);
    const pendHoje = SB.store.pendencias().filter((p) => p.status !== "feita" && (p.horizonte === "hoje" || (p.prazo && p.prazo <= hoje)));
    const fila = filaRevisao();
    const partes = [
      registroHoje.length ? `${registroHoje.length} ação(ões) registrada(s) hoje` : "nenhuma ação registrada hoje ainda",
      pendHoje.length ? `${pendHoje.length} pendência(s) para hoje` : "nada pendente para hoje",
      fila.length ? `${fila.length} memória(s) pedindo revisão` : "revisão em dia"
    ];
    return partes.join(" · ");
  }

  SB.agentes = { AGENTES, ETAPAS, classificar, conectar, processar, filaRevisao, revisar, perguntar, metricas, evolucao, resumoDia, similaridade };
})();
