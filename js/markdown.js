/*
 * Markdown leve próprio. Não interpreta HTML: cada trecho vira nó de texto ou
 * elemento construído por SB.el(). Links só http/https/mailto; [[wikilink]] resolve por título.
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;

  const TOKEN = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*)|(\[\[[^\]\n]{1,200}\]\])|(\[[^\]\n]{1,300}\]\([^)\s]{1,2048}\))/g;

  /**
   * Inline: devolve array de nós/strings.
   * opts.resolverWiki(titulo) -> id da nota ou null.
   */
  function inline(texto, opts) {
    const saida = [];
    let ultimo = 0;
    TOKEN.lastIndex = 0;
    let m = TOKEN.exec(texto);
    while (m !== null) {
      if (m.index > ultimo) saida.push(texto.slice(ultimo, m.index));
      const t = m[0];
      if (m[1]) {
        saida.push(SB.el("code", { text: t.slice(1, -1) }));
      } else if (m[2]) {
        saida.push(SB.el("strong", { text: t.slice(2, -2) }));
      } else if (m[3]) {
        saida.push(SB.el("em", { text: t.slice(1, -1) }));
      } else if (m[4]) {
        const titulo = t.slice(2, -2).trim();
        const id = opts?.resolverWiki ? opts.resolverWiki(titulo) : null;
        saida.push(
          id
            ? SB.el("a", { href: `#/nota/${encodeURIComponent(id)}`, class: "wiki", text: titulo })
            : SB.el("span", { class: "wiki wiki-vazio", text: titulo, title: "Esta nota ainda não existe" })
        );
      } else if (m[5]) {
        const r = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(t);
        const href = SB.linkSeguro(r[2]);
        saida.push(href ? SB.el("a", { href, rel: "noopener noreferrer", text: r[1] }) : r[1]);
      }
      ultimo = TOKEN.lastIndex;
      m = TOKEN.exec(texto);
    }
    if (ultimo < texto.length) saida.push(texto.slice(ultimo));
    return saida;
  }

  /** Renderiza texto Markdown em um DocumentFragment seguro. */
  SB.md = {
    render(texto, opts) {
      const frag = document.createDocumentFragment();
      const linhas = String(texto || "").split(/\r?\n/);
      let paragrafo = [];
      let i = 0;

      const fechaParagrafo = () => {
        if (paragrafo.length) {
          frag.append(SB.el("p", null, inline(paragrafo.join(" "), opts)));
          paragrafo = [];
        }
      };

      while (i < linhas.length) {
        const linha = linhas[i];

        if (/^```/.test(linha)) {
          fechaParagrafo();
          const codigo = [];
          i += 1;
          while (i < linhas.length && !/^```/.test(linhas[i])) {
            codigo.push(linhas[i]);
            i += 1;
          }
          i += 1;
          frag.append(SB.el("pre", null, SB.el("code", { text: codigo.join("\n") })));
          continue;
        }

        const cabeca = /^(#{1,3})\s+(.*)$/.exec(linha);
        if (cabeca) {
          fechaParagrafo();
          // # vira h2, ## vira h3, ### vira h4 (o título da nota já é h1)
          const nivel = cabeca[1].length + 1;
          frag.append(SB.el(`h${nivel}`, null, inline(cabeca[2], opts)));
          i += 1;
          continue;
        }

        const itemNao = /^\s*[-*]\s+(.*)$/.exec(linha);
        const itemSim = /^\s*\d+[.)]\s+(.*)$/.exec(linha);
        if (itemNao || itemSim) {
          fechaParagrafo();
          const ordenada = Boolean(itemSim);
          const itens = [];
          const padrao = ordenada ? /^\s*\d+[.)]\s+(.*)$/ : /^\s*[-*]\s+(.*)$/;
          while (i < linhas.length && padrao.test(linhas[i])) {
            itens.push(SB.el("li", null, inline(padrao.exec(linhas[i])[1], opts)));
            i += 1;
          }
          frag.append(SB.el(ordenada ? "ol" : "ul", null, itens));
          continue;
        }

        if (linha.trim() === "") {
          fechaParagrafo();
        } else {
          paragrafo.push(linha.trim());
        }
        i += 1;
      }
      fechaParagrafo();
      return frag;
    }
  };
})();
