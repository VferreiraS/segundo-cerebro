/*
 * Memória viva: recall 100% local (sem API, sem embeddings, sem biblioteca).
 * Pontuação determinística. Texto da memória é HOSTIL: quem exibe usa textContent ou SB.busca.comDestaque.
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;

  const DIA_MS = 86400000;

  /** Palavras de ligação pt-BR com 3 letras ou mais (as de 1–2 letras já saem pelo tamanho). */
  const STOPWORDS = new Set([
    "que", "qual", "quais", "quando", "onde", "como", "meu", "minha", "meus", "minhas", "para", "pra", "com",
    "sobre", "isso", "esta", "este", "uma", "uns", "umas", "dos", "das", "nos", "nas", "pelo", "pela", "foi",
    "ser", "sou", "tem", "ter", "mas", "sao"
  ]);

  /** Sinônimos locais, curtos e editáveis. Cada grupo acha o mesmo assunto. */
  const SINONIMOS = [
    ["preco", "valor", "custo"],
    ["lembrar", "recordar"],
    ["rotina", "habito"],
    ["preferencia", "gosto"],
    ["decisao", "decidi"],
    ["trabalho", "emprego", "servico"],
    ["dinheiro", "grana", "pagamento"],
    ["casa", "lar", "moradia"],
    ["comprar", "adquirir"],
    ["lembrete", "pendencia", "tarefa"],
    ["projeto", "app", "site", "sistema"]
  ];

  const PESO = { titulo: 5, tags: 4, porque: 3, projeto: 3, corpo: 2 };
  const CAMPOS_FORTES = new Set(["titulo", "tags"]);

  /** Palavras normalizadas (sem acento, minúsculas) de um texto ou lista de textos. */
  function palavras(texto) {
    const base = Array.isArray(texto) ? texto.join(" ") : texto;
    return SB.norm(base || "")
      .split(/[^a-z0-9]+/)
      .filter(Boolean);
  }

  function termosDaPergunta(pergunta) {
    const achados = new Set();
    for (const p of palavras(pergunta)) {
      if (p.length < 3 || STOPWORDS.has(p)) continue;
      achados.add(p);
    }
    return [...achados];
  }

  const variantesDe = (termo) => SINONIMOS.find((grupo) => grupo.includes(termo)) || [termo];

  function diasDesde(iso, agora = Date.now()) {
    const t = Date.parse(iso);
    return Number.isFinite(t) ? Math.max(0, (agora - t) / DIA_MS) : 0;
  }

  /** Acertos de um termo num campo: exatos (palavra igual) e por prefixo (≥4 letras). */
  function acertosNoCampo(palavrasDoCampo, variantes) {
    let exatos = 0;
    let prefixos = 0;
    for (const p of palavrasDoCampo) {
      if (variantes.includes(p)) exatos += 1;
      else if (variantes.some((v) => v.length >= 4 && p.startsWith(v))) prefixos += 1;
    }
    return { exatos, prefixos };
  }

  /** Melhor campo para um termo: título e tags pesam mais; prefixo vale metade; repetição no corpo satura. */
  function pontuarTermo(termo, campos) {
    const variantes = variantesDe(termo);
    let melhor = 0;
    let forte = false;
    let casou = false;
    let repeticoesNoCorpo = 0;
    for (const [campo, palavrasDoCampo] of Object.entries(campos)) {
      const { exatos, prefixos } = acertosNoCampo(palavrasDoCampo, variantes);
      if (!exatos && !prefixos) continue;
      casou = true;
      const peso = PESO[campo] * (exatos ? 1 : 0.5);
      if (peso > melhor) melhor = peso;
      if (CAMPOS_FORTES.has(campo)) forte = true;
      if (campo === "corpo") repeticoesNoCorpo = exatos + prefixos;
    }
    const repeticao = repeticoesNoCorpo > 1 ? 0.5 * Math.log1p(repeticoesNoCorpo) : 0;
    return { casou, forte, pontos: casou ? melhor + repeticao : 0 };
  }

  /**
   * Pontua um item pela pergunta. Regras (plano 02): cobertura = termos casados / termos da pergunta;
   * precisa de 1 termo forte (título/tag) ou 2 fracos; confiança, recência, reforço e fixada multiplicam.
   * Devolve null se não lembra.
   */
  function pontuar(item, termos, agora) {
    let soma = 0;
    let casados = 0;
    let fortes = 0;
    let fracos = 0;
    for (const termo of termos) {
      const r = pontuarTermo(termo, item.campos);
      if (!r.casou) continue;
      casados += 1;
      soma += r.pontos;
      if (r.forte) fortes += 1;
      else fracos += 1;
    }
    if (casados === 0) return null;
    if (fortes < 1 && fracos < 2) return null;

    const todas = Object.values(item.campos).flat().join(" ");
    const frase = termos.length >= 2 && ` ${todas} `.includes(` ${termos.join(" ")} `) ? 3 : 0;
    const cobertura = casados / termos.length;
    const fatorConfianca = 0.5 + 0.5 * item.confianca;
    const recencia = Math.pow(0.5, diasDesde(item.atualizadaEm, agora) / 90);
    const reforco = Math.min(0.3, 0.05 * item.reforcos);
    const bonusFixada = item.fixada ? 0.2 : 0;
    const score = cobertura * (soma + frase) * fatorConfianca * (1 + 0.15 * recencia + reforco + bonusFixada);
    return { score, casados, incerto: item.confianca < 0.4 };
  }

  function montarItem(base) {
    const campos = {
      titulo: palavras(base.titulo),
      tags: palavras(base.tags),
      porque: palavras(base.porque),
      projeto: palavras(base.projeto),
      corpo: palavras(base.corpo)
    };
    return { ...base, campos };
  }

  /** Memórias ativas e notas visíveis, prontas para pontuar. Notas têm confiança padrão 0,9. */
  function itensDaBase() {
    const itens = [];
    for (const m of SB.store.memoriasAtivas()) {
      itens.push(
        montarItem({
          tipo: "memoria",
          id: m.id,
          titulo: m.afirmacao,
          tags: m.tags,
          porque: "",
          corpo: m.detalhe,
          projeto: SB.store.nomeProjeto(m.projeto),
          confianca: m.confianca,
          atualizadaEm: m.atualizadaEm,
          reforcos: m.reforcos,
          fixada: m.fixada,
          ref: m.fonte.ref,
          linksDiretos: m.links,
          origem: m
        })
      );
    }
    for (const n of SB.store.notas()) {
      if (n.arquivada || n.substituidaPor) continue;
      itens.push(
        montarItem({
          tipo: "nota",
          id: n.id,
          titulo: n.titulo,
          tags: n.tags,
          porque: n.porque,
          corpo: n.corpo,
          projeto: SB.store.nomeProjeto(n.projeto),
          confianca: 0.9,
          atualizadaEm: n.atualizadaEm,
          reforcos: 0,
          fixada: n.fixada,
          ref: "",
          linksDiretos: [],
          origem: n
        })
      );
    }
    return itens;
  }

  /** Vizinhos de 1 salto: links de memória ou conexões do grafo de notas. */
  function vizinhosDe(item) {
    if (item.tipo === "memoria") return [...item.linksDiretos, item.ref].filter(Boolean);
    const c = SB.store.conexoes(item.origem);
    return [...c.saida, ...c.entrada];
  }

  function trechoDe(item) {
    if (item.tipo === "memoria") return item.corpo ? SB.trecho(item.corpo, 160) : "";
    return SB.trecho(item.porque || item.corpo, 160);
  }

  /**
   * "Perguntar à memória": devolve {termos, resultados, pares}. Cada resultado traz item, score,
   * casados, incerto, viaGrafo (título de quem trouxe o vizinho) e trecho. Nada é inventado: só o que está guardado.
   */
  function recordar(pergunta, opcoes) {
    const limite = Math.max(1, opcoes?.limite || 8);
    const agora = Date.now();
    const termos = termosDaPergunta(pergunta);
    if (!termos.length) return { termos, resultados: [], pares: [] };

    const itens = itensDaBase();
    const porId = new Map(itens.map((i) => [i.id, i]));
    const pontuados = [];
    for (const item of itens) {
      const r = pontuar(item, termos, agora);
      if (r) pontuados.push({ item, score: r.score, casados: r.casados, incerto: r.incerto, viaGrafo: null });
    }
    pontuados.sort((a, b) => b.score - a.score);

    const resultados = pontuados.slice(0, 5);
    const usados = new Set(resultados.map((r) => r.item.id));

    // "Isso me lembra outra coisa": vizinhos dos cinco primeiros, com 40% da pontuação de quem trouxe.
    for (const origem of resultados.slice()) {
      for (const idVizinho of vizinhosDe(origem.item)) {
        if (resultados.length >= limite) break;
        if (usados.has(idVizinho) || !porId.has(idVizinho)) continue;
        usados.add(idVizinho);
        const vizinho = porId.get(idVizinho);
        resultados.push({
          item: vizinho,
          score: origem.score * 0.4,
          casados: 0,
          incerto: vizinho.confianca < 0.4,
          viaGrafo: origem.item.titulo
        });
      }
    }
    for (const r of pontuados.slice(5)) {
      if (resultados.length >= limite) break;
      if (usados.has(r.item.id)) continue;
      usados.add(r.item.id);
      resultados.push(r);
    }

    resultados.sort((a, b) => b.score - a.score);
    const finais = resultados.slice(0, limite).map((r) => ({ ...r, trecho: trechoDe(r.item) }));

    // Duas versões fortes do mesmo assunto: o aviso fica com quem usa, que decide qual vale.
    const fortes = finais.filter((r) => r.item.tipo === "memoria" && r.item.confianca >= 0.7 && r.casados >= 2 && !r.viaGrafo);
    const pares = [];
    for (let i = 0; i < fortes.length && pares.length < 1; i += 1) {
      for (let j = i + 1; j < fortes.length && pares.length < 1; j += 1) {
        const a = fortes[i];
        const b = fortes[j];
        if (a.item.origem.tipo === b.item.origem.tipo && a.item.titulo !== b.item.titulo) pares.push([a, b]);
      }
    }
    return { termos, resultados: finais, pares };
  }

  /**
   * Força de uma memória em 1 a 5 (fixada = 5, sem decaimento).
   * Base: 0,4 + 0,1 por reforço (teto 1), vezes 0,5 por 180 dias desde o último reforço.
   * Decisões têm piso 0,2. "Fraca" e "enfraquecendo" são nível 1 e 2.
   */
  function forca(m, agora = Date.now()) {
    if (m.fixada) return { nivel: 5, rotulo: "Fixada", fixada: true, enfraquecendo: false };
    const dias = diasDesde(m.ultimoReforcoEm || m.atualizadaEm, agora);
    let base = Math.min(1, Math.max(0, 0.4 + 0.1 * m.reforcos + (m.ajusteForca || 0))) * Math.pow(0.5, dias / 180);
    if (m.tipo === "decisao") base = Math.max(base, 0.2);
    const nivel = Math.max(1, Math.min(5, Math.ceil(base * 5)));
    const rotulo = nivel <= 2 ? "Fraca" : nivel === 3 ? "Boa" : "Forte";
    return { nivel, rotulo, fixada: false, enfraquecendo: nivel <= 2 };
  }

  /** Confiança em linguagem simples, nunca número cru. */
  function confiancaTexto(c) {
    if (c >= 0.75) return "alta";
    if (c >= 0.5) return "média";
    return "incerta";
  }

  SB.memoria = { recordar, forca, confiancaTexto, termosDaPergunta, diasDesde };
})();
