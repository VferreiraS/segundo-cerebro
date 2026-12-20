/*
 * Utilitários base. Regra: texto de nota/captura/importação é HOSTIL.
 * Nunca usar innerHTML com dado do usuário: sempre SB.el() ou textContent.
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;

  /** Caracteres de controle e de controle bidi (anti-spoofing). */
  function ehControle(ch) {
    const c = ch.charCodeAt(0);
    return c <= 0x08 || c === 0x0b || c === 0x0c || (c >= 0x0e && c <= 0x1f) || c === 0x7f || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069);
  }

  /** Cria elemento. Atributos especiais: text (textContent), class, on<evento>, dataset. */
  SB.el = function el(tag, attrs, ...filhos) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [chave, valor] of Object.entries(attrs)) {
        if (valor === null || valor === undefined || valor === false) continue;
        if (chave === "class") node.className = valor;
        else if (chave === "text") node.textContent = String(valor);
        else if (chave === "dataset") Object.assign(node.dataset, valor);
        else if (chave.startsWith("on") && typeof valor === "function") {
          node.addEventListener(chave.slice(2), valor);
        } else if (chave === "value") node.value = String(valor);
        else if (chave === "checked") node.checked = valor === true;
        else if (chave === "disabled") node.disabled = valor === true;
        else node.setAttribute(chave, valor === true ? "" : String(valor));
      }
    }
    for (const filho of filhos.flat(Infinity)) {
      if (filho === null || filho === undefined || filho === false) continue;
      node.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
    }
    return node;
  };

  /** Só aceita links http, https e mailto. Qualquer outro esquema vira null. */
  SB.linkSeguro = function linkSeguro(url) {
    const texto = String(url || "").trim();
    const limpo = !/\s/.test(texto) && ![...texto].some((ch) => ehControle(ch));
    if (/^(https?:\/\/|mailto:)/i.test(texto) && limpo) return texto;
    return null;
  };

  /** Normaliza para busca: minúsculas e sem acento. */
  SB.norm = function norm(texto) {
    return String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  };

  /** Remove caracteres de controle e bidi (anti-spoofing) e limita tamanho. */
  SB.limpar = function limpar(texto, max) {
    let saida = "";
    for (const ch of String(texto ?? "")) {
      if (!ehControle(ch)) saida += ch;
    }
    return max ? saida.slice(0, max) : saida;
  };

  SB.novoId = function novoId(prefixo) {
    const aleatorio = Math.random().toString(36).slice(2, 7);
    return `${prefixo || "n"}_${Date.now().toString(36)}${aleatorio}`;
  };

  const pad = (n) => String(n).padStart(2, "0");

  /** Data local no formato AAAA-MM-DD. */
  SB.diaDe = function diaDe(data) {
    const d = data instanceof Date ? data : new Date(data);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  SB.hoje = function hoje() {
    return SB.diaDe(new Date());
  };

  /** Soma dias a uma data AAAA-MM-DD (ou a hoje, se omitida). */
  SB.somarDias = function somarDias(dia, n) {
    const base = dia ? new Date(`${dia}T12:00:00`) : new Date();
    if (!dia) base.setHours(12, 0, 0, 0);
    base.setDate(base.getDate() + n);
    return SB.diaDe(base);
  };

  SB.diasEntre = function diasEntre(diaA, diaB) {
    const a = new Date(`${diaA}T12:00:00`).getTime();
    const b = new Date(`${diaB}T12:00:00`).getTime();
    return Math.round((b - a) / 86400000);
  };

  SB.fmtDia = function fmtDia(dia) {
    if (!dia) return "";
    const [ano, mes, d] = dia.split("-");
    return `${d}/${mes}/${ano}`;
  };

  SB.fmtDiaLongo = function fmtDiaLongo(data) {
    return new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(data);
  };

  SB.fmtHora = function fmtHora(iso) {
    const d = new Date(iso);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  /** "agora", "há 5 min", "há 2 h", "ontem", "há 3 dias"… */
  SB.tempoRelativo = function tempoRelativo(iso) {
    if (!iso) return "";
    const minutos = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (minutos < 1) return "agora";
    if (minutos < 60) return `há ${minutos} min`;
    const horas = Math.round(minutos / 60);
    if (horas < 24) return `há ${horas} h`;
    const dias = SB.diasEntre(SB.diaDe(iso), SB.hoje());
    if (dias === 1) return "ontem";
    if (dias < 7) return `há ${dias} dias`;
    return SB.fmtDia(SB.diaDe(iso));
  };

  SB.trecho = function trecho(texto, max) {
    const limpo = String(texto || "")
      .replace(/[#*`>[\]]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const limite = max || 140;
    return limpo.length > limite ? `${limpo.slice(0, limite - 1).trimEnd()}…` : limpo;
  };

  /** Limpa conteúdo de um nó sem innerHTML. */
  SB.esvaziar = function esvaziar(node) {
    node.replaceChildren();
    return node;
  };
})();
