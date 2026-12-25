/*
 * Camada de dados. Fonte: localStorage (chave sb:dados:v1), schema 2 (o schema 1 continua sendo lido).
 * Todo dado que entra (import, JSON, MD) passa por sanitizarNota() / sanitizarMemoria() antes de tocar na base.
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;

  const CHAVE_DADOS = "sb:dados:v1";
  const CHAVE_PREFS = "sb:prefs:v1";
  /** Cópia do schema 1 feita uma vez, antes da primeira gravação no schema 2. Serve de rollback. */
  const CHAVE_PRE_MEMORIA = "sb:dados:v1:pre-memoria";
  const SCHEMA = 2;
  const SCHEMAS_ACEITOS = [1, 2];
  const MAX_NOTAS = 20000;
  const MAX_MEMORIAS = 5000;
  const MAX_REGISTRO = 1000;
  const AGENTES_REGISTRO = ["capturador", "classificador", "conector", "revisor", "registrador", "resumidor", "sistema"];
  const TIPOS = ["nota", "captura", "link", "pessoa", "pendencia", "decisao", "diario"];
  const HORIZONTES = ["hoje", "semana", "depois", ""];
  const COR_PADRAO = "#8593A7";

  /** Memória: seis tipos fechados (plano 01). */
  const MEMORIA_TIPOS = ["fato", "preferencia", "decisao", "pessoa", "projeto", "rotina"];
  const MEMORIA_STATUS = ["ativa", "esquecida", "substituida"];
  const CAMADAS = ["publico", "projetos", "pessoal"];
  const FONTES_MEMORIA = ["usuario", "observado", "importado", "exemplo"];
  const CONFIANCA_POR_FONTE = { usuario: 0.95, observado: 0.6, importado: 0.7, exemplo: 0.5 };
  /** Tipos que ficam na camada pessoal mesmo quando têm projeto. */
  const MEMORIA_TIPOS_PESSOAIS = ["pessoa", "preferencia", "rotina"];

  /** Projetos fixos do shell público: só nomes neutros/fictícios, nenhum dado pessoal. */
  const PROJETOS_PADRAO = [
    { id: "stok", nome: "StoK", descricao: "Controle de estoque para lojas", cor: "#4CC38A", status: "ativo" },
    { id: "kasko", nome: "KasKo", descricao: "Retornáveis e comodatos para distribuidoras", cor: "#7FB4E8", status: "ativo" },
    { id: "fato-gerado", nome: "Fato Gerado", descricao: "Vídeos curtos de curiosidades", cor: "#C792EA", status: "ativo" },
    { id: "galeria-fotos", nome: "Galeria de fotos", descricao: "Álbum de fotos de exemplo", cor: "#E8B34B", status: "ativo" }
  ];

  const agoraISO = () => new Date().toISOString();

  function isoValido(valor) {
    if (typeof valor !== "string" || valor.length > 40) return null;
    return Number.isNaN(Date.parse(valor)) ? null : valor;
  }

  function diaValido(valor) {
    return typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : "";
  }

  function listaDeTextos(valor, max, tamanho) {
    if (!Array.isArray(valor)) return [];
    return valor
      .filter((item) => typeof item === "string")
      .map((item) => SB.limpar(item.trim(), tamanho))
      .filter(Boolean)
      .slice(0, max);
  }

  const clamp01 = (x) => Math.min(1, Math.max(0, x));

  function inteiroNaoNegativo(valor, padrao) {
    return Number.isInteger(valor) && valor >= 0 ? Math.min(valor, 100000) : padrao;
  }

  /** Normaliza uma nota vinda de qualquer lugar. Devolve null se não tiver id. */
  function sanitizarNota(n) {
    if (!n || typeof n !== "object") return null;
    const id = SB.limpar(n.id, 80).trim();
    if (!id) return null;
    const tipo = TIPOS.includes(n.tipo) ? n.tipo : "nota";
    const criadaEm = isoValido(n.criadaEm) || agoraISO();
    const atualizadaEm = isoValido(n.atualizadaEm) || criadaEm;
    return {
      id,
      tipo,
      titulo: SB.limpar(n.titulo, 300).trim() || "(sem título)",
      corpo: SB.limpar(n.corpo, 200000),
      projeto: typeof n.projeto === "string" ? SB.limpar(n.projeto, 80) : "",
      tags: listaDeTextos(n.tags, 30, 40),
      links: listaDeTextos(n.links, 100, 80),
      criadaEm,
      atualizadaEm,
      fixada: n.fixada === true,
      arquivada: n.arquivada === true,
      exemplo: n.exemplo === true,
      processada: typeof n.processada === "boolean" ? n.processada : tipo !== "captura" && tipo !== "link",
      status: n.status === "feita" ? "feita" : "aberta",
      prazo: diaValido(n.prazo),
      horizonte: HORIZONTES.includes(n.horizonte) ? n.horizonte : "",
      data: diaValido(n.data),
      porque: SB.limpar(n.porque, 1000),
      substitui: SB.limpar(n.substitui, 80),
      substituidaPor: SB.limpar(n.substituidaPor, 80)
    };
  }

  /** Normaliza uma memória (schema 2). Sem afirmação ou sem id, devolve null. */
  function sanitizarMemoria(m) {
    if (!m || typeof m !== "object") return null;
    const id = SB.limpar(m.id, 80).trim();
    const afirmacao = SB.limpar(m.afirmacao, 500).trim();
    if (!id || !afirmacao) return null;
    const tipo = MEMORIA_TIPOS.includes(m.tipo) ? m.tipo : "fato";
    const fonteTipo = FONTES_MEMORIA.includes(m.fonte?.tipo) ? m.fonte.tipo : "usuario";
    const projeto = typeof m.projeto === "string" ? SB.limpar(m.projeto, 80) : "";
    const criadaEm = isoValido(m.criadaEm) || agoraISO();
    const atualizadaEm = isoValido(m.atualizadaEm) || criadaEm;
    const confiancaInformada = typeof m.confianca === "number" && Number.isFinite(m.confianca);
    const camadaPadrao = projeto && !MEMORIA_TIPOS_PESSOAIS.includes(tipo) ? "projetos" : "pessoal";
    return {
      id,
      tipo,
      afirmacao,
      detalhe: SB.limpar(m.detalhe, 2000),
      projeto,
      tags: listaDeTextos(m.tags, 20, 40),
      links: listaDeTextos(m.links, 50, 80),
      confianca: confiancaInformada ? clamp01(m.confianca) : CONFIANCA_POR_FONTE[fonteTipo],
      fonte: { tipo: fonteTipo, ref: SB.limpar(m.fonte?.ref, 80) },
      camada: CAMADAS.includes(m.camada) ? m.camada : camadaPadrao,
      status: MEMORIA_STATUS.includes(m.status) ? m.status : "ativa",
      fixada: m.fixada === true,
      substitui: SB.limpar(m.substitui, 80),
      substituidaPor: SB.limpar(m.substituidaPor, 80),
      reforcos: inteiroNaoNegativo(m.reforcos, 1),
      ultimoReforcoEm: isoValido(m.ultimoReforcoEm) || criadaEm,
      ultimaVezLembradaEm: isoValido(m.ultimaVezLembradaEm) || "",
      vezesLembrada: inteiroNaoNegativo(m.vezesLembrada, 0),
      revisoes: inteiroNaoNegativo(m.revisoes, 0),
      esquecimentos: inteiroNaoNegativo(m.esquecimentos, 0),
      ultimaRevisaoEm: isoValido(m.ultimaRevisaoEm) || "",
      proximaRevisaoEm: diaValido(m.proximaRevisaoEm),
      ajusteForca: typeof m.ajusteForca === "number" && Number.isFinite(m.ajusteForca) ? Math.min(0.5, Math.max(-0.5, m.ajusteForca)) : 0,
      criadaEm,
      atualizadaEm,
      exemplo: m.exemplo === true
    };
  }

  /** Registro de ações dos agentes: cada ação com motivo (v3). Texto hostil, exibido com textContent. */
  function sanitizarRegistro(r) {
    if (!r || typeof r !== "object") return null;
    const id = SB.limpar(r.id, 80).trim();
    const acao = SB.limpar(r.acao, 80).trim();
    if (!id || !acao) return null;
    return {
      id,
      em: isoValido(r.em) || agoraISO(),
      agente: AGENTES_REGISTRO.includes(r.agente) ? r.agente : "sistema",
      acao,
      motivo: SB.limpar(r.motivo, 600),
      alvoId: SB.limpar(r.alvoId, 80),
      alvoTitulo: SB.limpar(r.alvoTitulo, 220)
    };
  }

  function sanitizarProjeto(p) {
    if (!p || typeof p !== "object") return null;
    const id = SB.limpar(p.id, 80).trim();
    if (!id) return null;
    return {
      id,
      nome: SB.limpar(p.nome, 80).trim() || id,
      descricao: SB.limpar(p.descricao, 200),
      cor: /^#[0-9a-fA-F]{6}$/.test(p.cor) ? p.cor : COR_PADRAO,
      status: SB.limpar(p.status, 20) || "ativo"
    };
  }

  function semIdRepetido(lista) {
    const vistos = new Set();
    return lista.filter((x) => (vistos.has(x.id) ? false : vistos.add(x.id)));
  }

  /** Valida um objeto de backup/import. Aceita schema 1 (sem memórias) e 2. */
  function validar(obj) {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return { ok: false, erro: "O arquivo não tem a estrutura esperada." };
    if (!SCHEMAS_ACEITOS.includes(obj.schema)) return { ok: false, erro: `Versão de dados desconhecida (schema ${String(obj.schema)}).` };
    if (!Array.isArray(obj.notas)) return { ok: false, erro: "Faltam as notas no arquivo." };
    if (obj.notas.length > MAX_NOTAS) return { ok: false, erro: "Arquivo grande demais para importar aqui." };
    const brutas = obj.schema === 2 && obj.memorias !== undefined ? obj.memorias : [];
    if (!Array.isArray(brutas)) return { ok: false, erro: "As memórias do arquivo estão em formato inválido." };
    if (brutas.length > MAX_MEMORIAS) return { ok: false, erro: "Arquivo com memórias demais para importar aqui." };
    const notas = semIdRepetido(obj.notas.map(sanitizarNota).filter(Boolean));
    const memorias = semIdRepetido(brutas.map(sanitizarMemoria).filter(Boolean));
    const projetos = Array.isArray(obj.projetos) ? obj.projetos.map(sanitizarProjeto).filter(Boolean) : [];
    const registro = Array.isArray(obj.registro)
      ? semIdRepetido(obj.registro.map(sanitizarRegistro).filter(Boolean)).slice(-MAX_REGISTRO)
      : [];
    return {
      ok: true,
      notas,
      projetos,
      memorias,
      registro,
      descartadas: obj.notas.length - notas.length + (brutas.length - memorias.length)
    };
  }

  function projetosComPadroes(lista) {
    const porId = new Map();
    for (const p of PROJETOS_PADRAO) porId.set(p.id, { ...p });
    for (const p of lista || []) porId.set(p.id, { ...(porId.get(p.id) || {}), ...p });
    return [...porId.values()];
  }

  /**
   * Notas/memórias locais podem apontar para um projeto que não está na lista
   * (ex.: id de uma versão antiga do shell ou de um import sem o projeto).
   * Recria o cartão a partir do próprio id guardado no aparelho, para o item
   * não ficar órfão. Nenhum nome pessoal mora no código: o nome vem do dado local.
   */
  function garantirProjetosReferenciados() {
    const conhecidos = new Set(estado.projetos.map((p) => p.id));
    for (const item of [...estado.notas, ...estado.memorias]) {
      const id = item.projeto;
      if (!id || conhecidos.has(id)) continue;
      conhecidos.add(id);
      const nome = id
        .split("-")
        .filter(Boolean)
        .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1))
        .join(" ");
      estado.projetos.push({
        id,
        nome: nome || id,
        descricao: "Projeto guardado neste aparelho",
        cor: COR_PADRAO,
        status: "ativo"
      });
    }
  }

  /** Estado em memória. Sempre passa por SB.store. */
  const estado = { schema: SCHEMA, notas: [], projetos: projetosComPadroes([]), memorias: [], registro: [] };
  let timer = null;
  let aoErro = null;

  function carregarBruto() {
    let bruto;
    try {
      bruto = localStorage.getItem(CHAVE_DADOS);
    } catch {
      return { erro: "Este navegador não deixa guardar dados aqui." };
    }
    if (bruto === null) return { vazio: true };
    let obj;
    try {
      obj = JSON.parse(bruto);
    } catch {
      // Nunca descartar em silêncio: guarda uma cópia bruta antes de seguir.
      try {
        localStorage.setItem(`sb:dados-corrompidos:${Date.now()}`, bruto);
      } catch {
        // sem espaço: segue sem cópia
      }
      return { erro: "Os dados salvos estavam corrompidos. Guardei uma cópia bruta antes de começar de novo." };
    }
    if (obj && typeof obj.schema === "number" && obj.schema > SCHEMA) {
      return { erro: "Estes dados são de uma versão mais nova do painel. Exporte o arquivo bruto antes de continuar." };
    }
    // Migração: guarda o schema 1 intacto, uma única vez, antes de qualquer gravação.
    if (obj && obj.schema === 1) {
      try {
        if (localStorage.getItem(CHAVE_PRE_MEMORIA) === null) localStorage.setItem(CHAVE_PRE_MEMORIA, bruto);
      } catch {
        // sem espaço: a migração segue sem cópia de segurança
      }
    }
    const v = validar(obj);
    if (!v.ok) return { erro: v.erro };
    return { dados: v };
  }

  // Se os dados salvos não puderam ser lidos, nada é gravado por cima deles.
  let somenteLeitura = false;

  /** Acha o índice de uma memória pelo id; -1 se não existe. */
  const indiceMemoria = (id) => estado.memorias.findIndex((m) => m.id === id);

  SB.store = {
    /** Carrega do armazenamento. Devolve {vazio} | {erro} | {ok}. */
    carregar() {
      const r = carregarBruto();
      somenteLeitura = Boolean(r.erro);
      if (r.dados) {
        estado.notas = r.dados.notas;
        estado.projetos = projetosComPadroes(r.dados.projetos);
        estado.memorias = r.dados.memorias;
        estado.registro = r.dados.registro || [];
        garantirProjetosReferenciados();
        return { ok: true };
      }
      if (r.vazio) {
        estado.notas = [];
        estado.projetos = projetosComPadroes([]);
        estado.memorias = [];
        estado.registro = [];
        return { vazio: true };
      }
      return { erro: r.erro };
    },

    schema: SCHEMA,
    tipos: TIPOS,
    horizontes: HORIZONTES,
    memoriaTipos: MEMORIA_TIPOS,
    camadas: CAMADAS,
    fontesMemoria: FONTES_MEMORIA,
    projetosPadrao: PROJETOS_PADRAO,
    sanitizarNota,
    sanitizarMemoria,
    sanitizarRegistro,
    validar,

    notas: () => estado.notas,
    projetos: () => estado.projetos,
    nota: (id) => estado.notas.find((n) => n.id === id) || null,
    projeto: (id) => estado.projetos.find((p) => p.id === id) || null,
    nomeProjeto: (id) => (id && SB.store.projeto(id) ? SB.store.projeto(id).nome : ""),

    /** Notas visíveis (não arquivadas) de um tipo. */
    doTipo(tipo, incluirArquivadas) {
      return estado.notas.filter((n) => n.tipo === tipo && (incluirArquivadas || !n.arquivada));
    },

    pendencias: () => estado.notas.filter((n) => n.tipo === "pendencia" && !n.arquivada),
    decisoes: () => estado.notas.filter((n) => n.tipo === "decisao" && !n.arquivada),
    inbox: () => estado.notas.filter((n) => !n.processada && !n.arquivada),

    criar(campos) {
      const agora = agoraISO();
      const nota = sanitizarNota({ ...campos, id: SB.novoId("n"), criadaEm: agora, atualizadaEm: agora });
      estado.notas.push(nota);
      SB.store.salvar();
      return nota;
    },

    atualizar(id, mudancas) {
      const indice = estado.notas.findIndex((n) => n.id === id);
      if (indice < 0) return null;
      const atual = estado.notas[indice];
      const nova = sanitizarNota({ ...atual, ...mudancas, id: atual.id, criadaEm: atual.criadaEm, atualizadaEm: agoraISO() });
      estado.notas[indice] = nova;
      SB.store.salvar();
      return nova;
    },

    /** Remove e devolve o que foi removido, para o botão Desfazer. */
    remover(id) {
      const indice = estado.notas.findIndex((n) => n.id === id);
      if (indice < 0) return null;
      const [nota] = estado.notas.splice(indice, 1);
      SB.store.salvar();
      return { nota, indice };
    },

    restaurar(removido) {
      if (!removido) return;
      const pos = Math.min(removido.indice, estado.notas.length);
      estado.notas.splice(pos, 0, removido.nota);
      SB.store.salvar();
    },

    /** Wikilinks [[Título]] do corpo, sem duplicar. */
    wikilinks(corpo) {
      const achados = new Set();
      const regex = /\[\[([^\]\n]{1,200})\]\]/g;
      let m = regex.exec(String(corpo || ""));
      while (m) {
        achados.add(m[1].trim());
        m = regex.exec(String(corpo || ""));
      }
      return [...achados];
    },

    /** Acha nota pelo título normalizado (estilo Obsidian). */
    porTitulo(titulo) {
      const alvo = SB.norm(titulo).trim();
      return estado.notas.find((n) => !n.arquivada && SB.norm(n.titulo).trim() === alvo) || null;
    },

    /** Ids de notas ligadas a esta, nos dois sentidos. */
    conexoes(nota) {
      const saida = new Set([...nota.links, nota.substitui, nota.substituidaPor].filter(Boolean));
      for (const titulo of SB.store.wikilinks(nota.corpo)) {
        const alvo = SB.store.porTitulo(titulo);
        if (alvo && alvo.id !== nota.id) saida.add(alvo.id);
      }
      saida.delete(nota.id);
      const entrada = new Set();
      for (const outra of estado.notas) {
        if (outra.id === nota.id) continue;
        const ligaAqui =
          outra.links.includes(nota.id) || outra.substitui === nota.id || outra.substituidaPor === nota.id ||
          SB.store.wikilinks(outra.corpo).some((t) => SB.norm(t).trim() === SB.norm(nota.titulo).trim());
        if (ligaAqui) entrada.add(outra.id);
      }
      return { saida: [...saida], entrada: [...entrada] };
    },

    // ------------------------------------------------------------ Memória viva (schema 2)

    memorias: () => estado.memorias,
    memoria: (id) => estado.memorias.find((m) => m.id === id) || null,
    memoriasAtivas: () => estado.memorias.filter((m) => m.status === "ativa"),

    /** Quantos itens de exemplo (fictícios) existem, em notas e memórias. */
    contarExemplos: () => estado.notas.filter((n) => n.exemplo).length + estado.memorias.filter((m) => m.exemplo).length,

    /**
     * Cria uma memória. Se já existe uma ativa com o mesmo texto (sem acento e caixa),
     * não duplica: reforça a existente. Devolve {memoria, nova} ou null.
     */
    criarMemoria(campos) {
      const afirmacao = SB.limpar(campos?.afirmacao, 500).trim();
      if (!afirmacao) return null;
      const chave = SB.norm(afirmacao).replace(/\s+/g, " ");
      const existente = estado.memorias.find((m) => m.status === "ativa" && SB.norm(m.afirmacao).replace(/\s+/g, " ") === chave);
      if (existente) {
        return { memoria: SB.store.reforcarMemoria(existente.id), nova: false };
      }
      if (estado.memorias.length >= MAX_MEMORIAS) return null;
      const agora = agoraISO();
      const nova = sanitizarMemoria({
        ...campos,
        afirmacao,
        id: SB.novoId("m"),
        criadaEm: agora,
        atualizadaEm: agora,
        ultimoReforcoEm: agora,
        reforcos: 1,
        vezesLembrada: 0,
        ultimaVezLembradaEm: "",
        status: "ativa"
      });
      if (!nova) return null;
      // Contradição não edita: a antiga sai de cena e aponta para a nova.
      const antiga = nova.substitui ? indiceMemoria(nova.substitui) : -1;
      if (antiga >= 0) {
        estado.memorias[antiga] = sanitizarMemoria({
          ...estado.memorias[antiga],
          status: "substituida",
          substituidaPor: nova.id,
          atualizadaEm: agora
        });
      }
      estado.memorias.push(nova);
      SB.store.salvar();
      return { memoria: nova, nova: true };
    },

    /** Edita campos de uma memória (mantém id, criação e contadores). */
    atualizarMemoria(id, mudancas) {
      const i = indiceMemoria(id);
      if (i < 0) return null;
      const atual = estado.memorias[i];
      const nova = sanitizarMemoria({ ...atual, ...mudancas, id: atual.id, criadaEm: atual.criadaEm, atualizadaEm: agoraISO() });
      if (!nova) return null;
      estado.memorias[i] = nova;
      SB.store.salvar();
      return nova;
    },

    /** Reforço: sobe a contagem e a confiança um pouco (teto 1). Não mexe em atualizadaEm. */
    reforcarMemoria(id) {
      const i = indiceMemoria(id);
      if (i < 0) return null;
      const atual = estado.memorias[i];
      const nova = sanitizarMemoria({
        ...atual,
        reforcos: atual.reforcos + 1,
        confianca: Math.min(1, atual.confianca + 0.05),
        ultimoReforcoEm: agoraISO()
      });
      estado.memorias[i] = nova;
      SB.store.salvar();
      return nova;
    },

    /** Conta uma vez que a memória apareceu numa resposta. */
    marcarLembrada(id) {
      const i = indiceMemoria(id);
      if (i < 0) return null;
      const atual = estado.memorias[i];
      const nova = sanitizarMemoria({ ...atual, vezesLembrada: atual.vezesLembrada + 1, ultimaVezLembradaEm: agoraISO() });
      estado.memorias[i] = nova;
      SB.store.salvar();
      return nova;
    },

    /** Esquecer: sai de uso mas não some do arquivo. Devolve o status anterior (para desfazer). */
    esquecerMemoria(id) {
      const i = indiceMemoria(id);
      if (i < 0) return null;
      const anterior = estado.memorias[i].status;
      estado.memorias[i] = sanitizarMemoria({ ...estado.memorias[i], status: "esquecida", atualizadaEm: agoraISO() });
      SB.store.salvar();
      return { anterior };
    },

    /** Apaga de vez. Devolve {memoria, indice} só para uso interno; a UI não oferece desfazer. */
    removerMemoria(id) {
      const i = indiceMemoria(id);
      if (i < 0) return null;
      const [memoria] = estado.memorias.splice(i, 1);
      SB.store.salvar();
      return { memoria, indice: i };
    },

    // ------------------------------------------------------------ Registro e revisão (v3)

    registro: () => estado.registro,

    /** Anota uma ação de agente com o motivo. Mantém só as últimas MAX_REGISTRO. */
    registrarAcao({ agente, acao, motivo, alvoId, alvoTitulo }) {
      const item = sanitizarRegistro({
        id: SB.novoId("r"),
        em: agoraISO(),
        agente,
        acao,
        motivo,
        alvoId: alvoId || "",
        alvoTitulo: alvoTitulo || ""
      });
      if (!item) return null;
      estado.registro.push(item);
      if (estado.registro.length > MAX_REGISTRO) estado.registro = estado.registro.slice(-MAX_REGISTRO);
      SB.store.salvar();
      return item;
    },

    /**
     * Revisão espaçada. Lembrou: reforço +1, ajuste de força sobe e o intervalo
     * cresce (1, 3, 7, 15, 30, 60 dias). Esqueceu: ajuste desce e volta amanhã.
     */
    revisarMemoria(id, lembrou) {
      const i = indiceMemoria(id);
      if (i < 0) return null;
      const atual = estado.memorias[i];
      const agora = agoraISO();
      const intervalos = [1, 3, 7, 15, 30, 60];
      const nivel = Math.min(intervalos.length - 1, atual.revisoes);
      const nova = sanitizarMemoria({
        ...atual,
        revisoes: atual.revisoes + 1,
        esquecimentos: atual.esquecimentos + (lembrou ? 0 : 1),
        ultimaRevisaoEm: agora,
        proximaRevisaoEm: SB.somarDias(null, lembrou ? intervalos[nivel] : 1),
        reforcos: lembrou ? atual.reforcos + 1 : atual.reforcos,
        confianca: lembrou ? Math.min(1, atual.confianca + 0.03) : Math.max(0, atual.confianca - 0.08),
        ajusteForca: lembrou ? Math.min(0.5, atual.ajusteForca + 0.15) : Math.max(-0.5, atual.ajusteForca - 0.25),
        ultimoReforcoEm: lembrou ? agora : atual.ultimoReforcoEm
      });
      estado.memorias[i] = nova;
      SB.store.salvar();
      return nova;
    },

    // ------------------------------------------------------------ Gravação

    /** Grava com atraso curto; erro de quota avisa e não perde o texto. */
    salvar() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => SB.store.gravarAgora(), 300);
    },

    gravarAgora() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (somenteLeitura) return false;
      const obj = {
        schema: SCHEMA,
        notas: estado.notas,
        projetos: estado.projetos.filter((p) => !isPadraoIgual(p)),
        memorias: estado.memorias,
        registro: estado.registro
      };
      try {
        localStorage.setItem(CHAVE_DADOS, JSON.stringify(obj));
        return true;
      } catch (erro) {
        if (aoErro) aoErro(erro);
        return false;
      }
    },

    onErro(fn) {
      aoErro = fn;
    },

    /** Primeira abertura: carrega os exemplos fictícios, uma vez. */
    semearExemplos() {
      const prefs = SB.store.prefs();
      const agora = Date.now();
      const quando = (dias) => new Date(agora + dias * 86400000).toISOString();
      const porDia = (dias) => SB.somarDias(null, dias);
      const materializados = (window.SB_SEED?.notas ? window.SB_SEED.notas : []).map((s) => {
        const criada = quando(s.criadaDias || 0);
        return sanitizarNota({
          ...s,
          exemplo: true,
          criadaEm: criada,
          atualizadaEm: quando(s.atualizadaDias || 0),
          prazo: typeof s.prazo === "number" ? porDia(s.prazo) : s.prazo,
          data: typeof s.data === "number" ? porDia(s.data) : s.data,
          processada: s.processada
        });
      });
      const existentes = new Set(estado.notas.map((n) => n.id));
      for (const n of materializados) if (n && !existentes.has(n.id)) estado.notas.push(n);

      const memoriasSemente = (window.SB_SEED?.memorias ? window.SB_SEED.memorias : []).map((s) => {
        const criada = quando(s.criadaDias || 0);
        return sanitizarMemoria({
          ...s,
          exemplo: true,
          fonte: { tipo: "exemplo", ref: s.fonte?.ref || "" },
          criadaEm: criada,
          atualizadaEm: criada,
          ultimoReforcoEm: criada
        });
      });
      const memExistentes = new Set(estado.memorias.map((m) => m.id));
      for (const m of memoriasSemente) if (m && !memExistentes.has(m.id)) estado.memorias.push(m);

      SB.store.setPrefs({ ...prefs, semente: true });
      SB.store.gravarAgora();
    },

    /** Apaga só os exemplos fictícios (notas e memórias). Devolve quantos saíram. */
    apagarExemplos() {
      const antes = estado.notas.length + estado.memorias.length;
      const idsExemplo = new Set([
        ...estado.notas.filter((n) => n.exemplo).map((n) => n.id),
        ...estado.memorias.filter((m) => m.exemplo).map((m) => m.id)
      ]);
      estado.notas = estado.notas.filter((n) => !n.exemplo);
      estado.memorias = estado.memorias.filter((m) => !m.exemplo);
      estado.registro = estado.registro.filter((r) => !idsExemplo.has(r.alvoId));
      SB.store.gravarAgora();
      return antes - (estado.notas.length + estado.memorias.length);
    },

    /** Substitui tudo pelo que veio (o chamador já fez backup). */
    substituirTudo(notas, projetos, memorias = [], registro = []) {
      estado.notas = notas.slice(0, MAX_NOTAS);
      estado.projetos = projetosComPadroes(projetos);
      estado.memorias = memorias.slice(0, MAX_MEMORIAS);
      estado.registro = (registro || []).slice(-MAX_REGISTRO);
      garantirProjetosReferenciados();
      return SB.store.gravarAgora();
    },

    /**
     * Mescla por id; vence o atualizadaEm mais novo. Nunca apaga nada.
     * Em memórias, os contadores (reforcos, vezesLembrada) ficam sempre com o maior dos dois lados.
     */
    mesclar(notas, projetos, memorias = [], registro = []) {
      const resumo = { novas: 0, atualizadas: 0, mantidas: 0 };
      const indice = new Map(estado.notas.map((n, i) => [n.id, i]));
      for (const recebida of notas) {
        if (!indice.has(recebida.id)) {
          estado.notas.push(recebida);
          indice.set(recebida.id, estado.notas.length - 1);
          resumo.novas += 1;
          continue;
        }
        const i = indice.get(recebida.id);
        const local = estado.notas[i];
        if (Date.parse(recebida.atualizadaEm) > Date.parse(local.atualizadaEm)) {
          estado.notas[i] = recebida;
          resumo.atualizadas += 1;
        } else {
          resumo.mantidas += 1;
        }
      }

      const resumoMem = { novas: 0, atualizadas: 0, mantidas: 0 };
      const indiceMem = new Map(estado.memorias.map((m, i) => [m.id, i]));
      for (const recebida of memorias) {
        if (!indiceMem.has(recebida.id)) {
          if (estado.memorias.length >= MAX_MEMORIAS) continue;
          estado.memorias.push(recebida);
          indiceMem.set(recebida.id, estado.memorias.length - 1);
          resumoMem.novas += 1;
          continue;
        }
        const i = indiceMem.get(recebida.id);
        const local = estado.memorias[i];
        const vencedora = Date.parse(recebida.atualizadaEm) > Date.parse(local.atualizadaEm) ? recebida : local;
        estado.memorias[i] = {
          ...vencedora,
          reforcos: Math.max(recebida.reforcos, local.reforcos),
          vezesLembrada: Math.max(recebida.vezesLembrada, local.vezesLembrada)
        };
        if (vencedora === recebida) resumoMem.atualizadas += 1;
        else resumoMem.mantidas += 1;
      }

      const idsRegistro = new Set(estado.registro.map((r) => r.id));
      for (const r of registro || []) if (!idsRegistro.has(r.id)) estado.registro.push(r);
      estado.registro = estado.registro.sort((a, b) => a.em.localeCompare(b.em)).slice(-MAX_REGISTRO);
      estado.projetos = projetosComPadroes([...estado.projetos, ...projetos]);
      garantirProjetosReferenciados();
      SB.store.gravarAgora();
      return { ...resumo, memorias: resumoMem };
    },

    /** Conta o que um import faria, sem gravar. */
    previaMescla(notas, memorias = []) {
      const contar = (recebidas, locais) => {
        const r = { novas: 0, atualizadas: 0, mantidas: 0 };
        for (const x of recebidas) {
          const local = locais.get(x.id);
          if (!local) r.novas += 1;
          else if (Date.parse(x.atualizadaEm) > Date.parse(local.atualizadaEm)) r.atualizadas += 1;
          else r.mantidas += 1;
        }
        return r;
      };
      return {
        ...contar(notas, new Map(estado.notas.map((n) => [n.id, n]))),
        memorias: contar(memorias, new Map(estado.memorias.map((m) => [m.id, m])))
      };
    },

    /** Preferências locais (sb:prefs:v1). */
    prefs() {
      try {
        const obj = JSON.parse(localStorage.getItem(CHAVE_PREFS) || "{}");
        return obj && typeof obj === "object" ? obj : {};
      } catch {
        return {};
      }
    },

    setPrefs(p) {
      try {
        localStorage.setItem(CHAVE_PREFS, JSON.stringify(p));
      } catch {
        // prefs são secundárias: ignora quota
      }
    },

    /** Objeto completo para exportar. */
    paraBackup() {
      return { schema: SCHEMA, exportadoEm: agoraISO(), notas: estado.notas, projetos: estado.projetos, memorias: estado.memorias, registro: estado.registro };
    },

    /** Backup sem a camada pessoal: sem memórias pessoais e sem notas de pessoas. */
    paraBackupSemPessoal() {
      return {
        schema: SCHEMA,
        exportadoEm: agoraISO(),
        notas: estado.notas.filter((n) => n.tipo !== "pessoa"),
        projetos: estado.projetos,
        memorias: estado.memorias.filter((m) => m.camada !== "pessoal"),
        // O registro pode citar títulos pessoais: sem camada pessoal, ele não vai.
        registro: []
      };
    },

    /** Apaga tudo do aparelho (notas, memórias, projetos extras e preferências de semente). */
    apagarTudo() {
      estado.notas = [];
      estado.memorias = [];
      estado.registro = [];
      estado.projetos = projetosComPadroes([]);
      SB.store.gravarAgora();
      SB.store.setPrefs({ semente: true });
      // Apagar tudo é tudo: cópia pré-migração e cópias de dados corrompidos também saem.
      try {
        for (const chave of Object.keys(localStorage)) {
          if (chave.startsWith("sb:dados-corrompidos:") || chave === CHAVE_PRE_MEMORIA) localStorage.removeItem(chave);
        }
      } catch {
        // sem acesso ao armazenamento: o restante já foi apagado
      }
    }
  };

  function isPadraoIgual(p) {
    const padrao = PROJETOS_PADRAO.find((x) => x.id === p.id);
    return !!padrao && JSON.stringify(padrao) === JSON.stringify(p);
  }

  // Salva ao sair da página, para não perder o último toque.
  window.addEventListener("pagehide", () => SB.store.gravarAgora());
})();
