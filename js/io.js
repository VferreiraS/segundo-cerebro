/*
 * Exportar / importar: JSON (backup e troca entre aparelhos), Markdown com frontmatter
 * (ponte para o Claude e para pastas) e resumo copiável. Nada sai do aparelho sozinho.
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;

  const LIMITE_ARQUIVO = 10 * 1024 * 1024;
  const CAMPOS_MD = [
    "id", "tipo", "titulo", "projeto", "tags", "links", "criadaEm", "atualizadaEm", "fixada", "arquivada",
    "exemplo", "processada", "status", "prazo", "horizonte", "data", "porque", "substitui", "substituidaPor"
  ];
  /** Memórias no Markdown: mesmo bloco de frontmatter (JSON por linha); o corpo é o detalhe. */
  const CAMPOS_MEMORIA_MD = [
    "id", "tipo", "afirmacao", "projeto", "tags", "links", "confianca", "fonte", "camada", "status", "fixada",
    "substitui", "substituidaPor", "reforcos", "ultimoReforcoEm", "ultimaVezLembradaEm", "vezesLembrada",
    "revisoes", "esquecimentos", "ultimaRevisaoEm", "proximaRevisaoEm", "ajusteForca",
    "criadaEm", "atualizadaEm", "exemplo"
  ];
  const MARCA_FIM = "<!-- fim-nota -->";

  function baixar(nome, conteudo, tipoMime) {
    const blob = new Blob([conteudo], { type: `${tipoMime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = SB.el("a", { href: url, download: nome, class: "oculto" });
    document.body.append(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 1000);
  }

  function marcarExportacao() {
    SB.store.setPrefs({ ...SB.store.prefs(), ultimaExportacao: new Date().toISOString() });
  }

  function notaParaMd(n) {
    const frontmatter = CAMPOS_MD.map((campo) => `${campo}: ${JSON.stringify(n[campo])}`);
    return ["---", ...frontmatter, "---", n.corpo, "", MARCA_FIM, ""].join("\n");
  }

  function memoriaParaMd(m) {
    const frontmatter = [`colecao: ${JSON.stringify("memoria")}`, ...CAMPOS_MEMORIA_MD.map((campo) => `${campo}: ${JSON.stringify(m[campo])}`)];
    return ["---", ...frontmatter, "---", m.detalhe, "", MARCA_FIM, ""].join("\n");
  }

  /** Lê o Markdown exportado pelo próprio painel. Devolve notas e memórias cruas (ainda sem sanitizar). */
  function parseMarkdown(texto) {
    const blocos = String(texto || "").split(`\n${MARCA_FIM}`);
    const notas = [];
    const memorias = [];
    let descartadas = 0;
    for (const bloco of blocos) {
      const linhas = bloco.split(/\r?\n/);
      const inicio = linhas.indexOf("---");
      if (inicio < 0) continue;
      const fim = linhas.indexOf("---", inicio + 1);
      if (fim < 0) {
        descartadas += 1;
        continue;
      }
      const obj = {};
      let ok = true;
      for (const linha of linhas.slice(inicio + 1, fim)) {
        const separador = linha.indexOf(":");
        if (separador < 1) continue;
        const chave = linha.slice(0, separador).trim();
        try {
          obj[chave] = JSON.parse(linha.slice(separador + 1).trim());
        } catch {
          ok = false;
        }
      }
      if (!ok || !obj.id) {
        descartadas += 1;
        continue;
      }
      const corpo = linhas.slice(fim + 1).join("\n").replace(/^\n+/, "").replace(/\n+$/, "");
      if (obj.colecao === "memoria") {
        obj.detalhe = corpo;
        delete obj.colecao;
        memorias.push(obj);
      } else {
        obj.corpo = corpo;
        notas.push(obj);
      }
    }
    return { notas, memorias, descartadas };
  }

  /** Resumo em Markdown para colar no Claude (pendências, inbox, recentes, projetos). */
  function resumoParaClaude() {
    const hoje = SB.hoje();
    const abertas = SB.store.pendencias().filter((p) => p.status !== "feita");
    const linhasPend = abertas
      .sort((a, b) => (a.prazo || "9999").localeCompare(b.prazo || "9999"))
      .slice(0, 20)
      .map((p) => `- ${p.titulo}${p.prazo ? ` (prazo ${SB.fmtDia(p.prazo)})` : ""}${p.projeto ? ` — ${SB.store.nomeProjeto(p.projeto)}` : ""}`);
    const recentes = [...SB.store.notas()]
      .filter((n) => !n.arquivada)
      .sort((a, b) => b.atualizadaEm.localeCompare(a.atualizadaEm))
      .slice(0, 5)
      .map((n) => `- ${n.titulo} (${SB.fmtDia(SB.diaDe(n.atualizadaEm))})`);
    const projetos = SB.store.projetos().map((p) => `- ${p.nome}: ${p.descricao}`);
    return [
      `# Resumo do Segundo Cérebro (${SB.fmtDia(hoje)})`,
      "",
      "## Pendências abertas",
      ...(linhasPend.length ? linhasPend : ["- Nenhuma pendência aberta."]),
      "",
      `## Inbox: ${SB.store.inbox().length} item(ns) sem organizar`,
      "",
      "## Mudou recentemente",
      ...(recentes.length ? recentes : ["- Nada ainda."]),
      "",
      "## Projetos",
      ...projetos,
      ""
    ].join("\n");
  }

  SB.io = {
    parseMarkdown,
    resumoParaClaude,
    notaParaMd,
    memoriaParaMd,

    /** Backup JSON. semPessoal = true tira a camada pessoal (memórias) e as notas de pessoas. */
    exportarJSON(opcoes) {
      const semPessoal = opcoes?.semPessoal === true;
      const obj = semPessoal ? SB.store.paraBackupSemPessoal() : SB.store.paraBackup();
      const sufixo = semPessoal ? "-sem-pessoal" : "";
      baixar(`segundo-cerebro${sufixo}-${SB.hoje()}.json`, JSON.stringify(obj, null, 2), "application/json");
      marcarExportacao();
      return obj;
    },

    exportarMarkdown(opcoes) {
      const semPessoal = opcoes?.semPessoal === true;
      const notas = semPessoal ? SB.store.paraBackupSemPessoal().notas : SB.store.notas();
      const memorias = semPessoal ? SB.store.paraBackupSemPessoal().memorias : SB.store.memorias();
      const cabecalho = `<!-- Segundo Cérebro: exportação em Markdown (schema ${SB.store.schema}). Um bloco por nota e por memória. -->\n\n`;
      const conteudo = cabecalho + notas.map(notaParaMd).join("\n") + memorias.map(memoriaParaMd).join("\n");
      const sufixo = semPessoal ? "-sem-pessoal" : "";
      baixar(`segundo-cerebro${sufixo}-${SB.hoje()}.md`, conteudo, "text/markdown");
      marcarExportacao();
    },

    /** Lê o arquivo escolhido e devolve {tipo, notas, projetos, memorias, descartadas} ou {erro}. */
    async lerArquivo(arquivo) {
      if (!arquivo) return { erro: "Nenhum arquivo escolhido." };
      if (arquivo.size > LIMITE_ARQUIVO) return { erro: "O arquivo passa de 10 MB. Divida em partes menores." };
      const texto = await arquivo.text();
      const nome = String(arquivo.name || "").toLowerCase();
      if (nome.endsWith(".json")) {
        let obj;
        try {
          obj = JSON.parse(texto);
        } catch {
          return { erro: "Este JSON não pôde ser lido. Confira se o arquivo não foi editado à mão." };
        }
        const v = SB.store.validar(obj);
        if (!v.ok) return { erro: v.erro };
        return { tipo: "json", notas: v.notas, projetos: v.projetos, memorias: v.memorias, registro: v.registro || [], descartadas: v.descartadas };
      }
      if (nome.endsWith(".md")) {
        const r = parseMarkdown(texto);
        const v = SB.store.validar({ schema: SB.store.schema, notas: r.notas, memorias: r.memorias });
        if (!v.ok) return { erro: v.erro };
        return { tipo: "md", notas: v.notas, projetos: [], memorias: v.memorias, registro: [], descartadas: r.descartadas + v.descartadas };
      }
      return { erro: "Use um arquivo .json (backup) ou .md exportado pelo painel." };
    }
  };
})();
