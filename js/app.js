/*
 * Bootstrap, roteamento por hash (funciona de file:// também), avisos, diálogo genérico,
 * atalhos de teclado, faixa offline e registro do service worker.
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;
  const el = SB.el;

  const ROTULOS = {
    inicio: "Início",
    busca: "Buscar",
    notas: "Notas",
    nota: "Nota",
    captura: "Inbox",
    grafo: "Grafo",
    projeto: "Projeto",
    pendencias: "Pendências",
    decisoes: "Decisões",
    memoria: "Memória",
    diario: "Diário",
    config: "Configurações"
  };

  let ultimaRota = null;
  let timerAviso = null;
  let instalacao = null;
  let erroCarga = null;

  function analisar(hash) {
    const semCerquilha = String(hash || "").replace(/^#\/?/, "");
    const [caminho, queryStr] = semCerquilha.split("?");
    const partes = (caminho || "")
      .split("/")
      .filter(Boolean)
      .map((p) => {
        try {
          return decodeURIComponent(p);
        } catch {
          return p;
        }
      });
    return { nome: partes[0] || "inicio", id: partes[1] || null, query: Object.fromEntries(new URLSearchParams(queryStr || "")) };
  }

  function visoes() {
    return {
      inicio: SB.views.inicio,
      busca: SB.views.busca,
      notas: SB.views.notas,
      nota: SB.views.nota,
      captura: SB.views.captura,
      grafo: SB.views.grafo,
      projeto: SB.views.projeto,
      pendencias: SB.views.pendencias,
      decisoes: SB.views.decisoes,
      memoria: SB.views.memoria,
      diario: SB.views.diario,
      config: SB.views.config
    };
  }

  function faixaExemplo() {
    const faixa = document.getElementById("faixa-exemplo");
    const quantos = SB.store.contarExemplos();
    faixa.hidden = quantos === 0;
    faixa.replaceChildren();
    if (!quantos) return;
    faixa.append(
      el("span", { text: "Dados de exemplo (fictícios). " }),
      el("button", {
        type: "button",
        class: "btn btn-mini",
        text: "Apagar exemplos e começar o seu",
        onclick: () => {
          SB.store.apagarExemplos();
          SB.app.aviso("Exemplos apagados.");
          SB.app.render();
        }
      })
    );
  }

  function atualizarNav(nome) {
    for (const a of document.querySelectorAll("[data-rota]")) {
      if (a.dataset.rota === nome) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
  }

  const SB_APP = {
    /** Redesenha a tela atual. Mantém o foco no mesmo id, se ele existir. */
    render() {
      const main = document.getElementById("app");
      const idFoco = document.activeElement?.id;
      const r = analisar(window.location.hash);
      const mudou = r.nome !== ultimaRota;
      ultimaRota = r.nome;
      faixaExemplo();
      atualizarNav(r.nome);
      main.replaceChildren();

      if (erroCarga) {
        SB.ui.montar(main, el("h1", { text: "Não consegui abrir seus dados" }), el("p", { text: erroCarga }));
        document.title = "Segundo Cérebro";
        return;
      }

      const view = visoes()[r.nome] || visoes().inicio;
      try {
        view(main, { id: r.id, query: r.query });
      } catch {
        main.replaceChildren(
          el("h1", { text: "Algo deu errado nesta tela" }),
          el("p", { text: "Seus dados continuam guardados. Tente voltar ao início." }),
          el("a", { class: "btn", href: "#/inicio", text: "Ir para o início" })
        );
      }
      document.title = `${ROTULOS[r.nome] || "Segundo Cérebro"} · Segundo Cérebro`;
      // Etiqueta "Último uso" da abertura: só neste aparelho, depois de desenhar
      // (assim a abertura mostra o uso anterior, não o de agora).
      SB.abertura?.registrarUso(r.nome);

      const alvo = idFoco ? document.getElementById(idFoco) : null;
      if (alvo && main.contains(alvo)) alvo.focus({ preventScroll: true });
      else if (mudou) main.focus({ preventScroll: false });
    },

    /** Aviso discreto: um por vez, some em 4–5 s, com ação opcional (desfazer, ver inbox). */
    aviso(texto, opcoes) {
      const op = opcoes || {};
      const area = document.getElementById("avisos");
      area.replaceChildren();
      const item = el("div", { class: "toast" }, el("span", { text: texto }));
      if (op.acao && op.fn) {
        item.append(
          el("button", {
            type: "button",
            class: "btn btn-mini",
            text: op.acao,
            onclick: () => {
              item.remove();
              op.fn();
              SB.app.render();
            }
          })
        );
      } else if (op.acao && op.rota) {
        item.append(el("a", { class: "btn btn-mini", href: op.rota, text: op.acao }));
      }
      area.append(item);
      if (timerAviso) clearTimeout(timerAviso);
      timerAviso = setTimeout(() => item.remove(), op.duracao || (op.acao ? 5000 : 4000));
    },

    /** Diálogo genérico. corpo = nós de formulário; aoSalvar roda ao enviar. */
    modal({ titulo, corpo, textoSalvar, aoSalvar }) {
      const dlg = document.getElementById("dlg-geral");
      dlg.replaceChildren();
      const form = el(
        "form",
        {
          method: "dialog",
          class: "captura-form",
          onsubmit: (ev) => {
            ev.preventDefault();
            aoSalvar();
            dlg.close();
          }
        },
        el("h2", { class: "dlg-titulo", text: titulo }),
        corpo,
        el(
          "div",
          { class: "acoes-dlg" },
          el("button", { type: "button", class: "btn", text: "Cancelar", onclick: () => dlg.close() }),
          el("button", { type: "submit", class: "btn btn-primario", text: textoSalvar || "Guardar" })
        )
      );
      dlg.append(form);
      dlg.showModal();
      const primeiro = form.querySelector("input, textarea, select");
      if (primeiro) primeiro.focus();
    },

    copiar(texto) {
      const fallback = () => {
        const area = document.getElementById("resumo-claude");
        if (area) {
          area.focus();
          area.select();
          const ok = document.execCommand?.("copy");
          SB.app.aviso(ok ? "Resumo copiado." : "Selecione o texto e copie manualmente.");
        }
      };
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(texto).then(
          () => SB.app.aviso("Resumo copiado."),
          () => fallback()
        );
      } else {
        fallback();
      }
    },

    podeInstalar: () => Boolean(instalacao),

    async instalar() {
      if (!instalacao) return;
      instalacao.prompt();
      await instalacao.userChoice;
      instalacao = null;
      SB.app.render();
    }
  };
  SB.app = SB_APP;

  function atalhos(ev) {
    const alvo = ev.target;
    const digitando = alvo && (alvo.tagName === "INPUT" || alvo.tagName === "TEXTAREA" || alvo.tagName === "SELECT" || alvo.isContentEditable);
    const dialogoAberto = Boolean(document.querySelector("dialog[open]"));
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") {
      ev.preventDefault();
      window.location.hash = "#/busca";
      setTimeout(() => {
        const campo = document.getElementById("q");
        if (campo) campo.focus();
      }, 0);
      return;
    }
    if (digitando || dialogoAberto || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key === "c") SB.captura.abrir({});
    else if (ev.key === "g") window.location.hash = "#/grafo";
    else if (ev.key === "d") window.location.hash = "#/diario";
  }

  function iniciar() {
    const carga = SB.store.carregar();
    if (carga.erro) erroCarga = carga.erro;
    if (carga.vazio && !SB.store.prefs().semente) SB.store.semearExemplos();

    SB.store.onErro(() => {
      SB.app.aviso("Não guardou: o espaço deste navegador acabou. Exporte agora para não perder nada.", {
        acao: "Exportar agora",
        fn: () => SB.io.exportarJSON()
      });
    });

    window.addEventListener("hashchange", () => SB_APP.render());
    document.addEventListener("keydown", atalhos);
    document.getElementById("btn-capturar").addEventListener("click", () => SB.captura.abrir({}));

    const offline = document.getElementById("offline");
    const atualizarRede = () => {
      offline.hidden = navigator.onLine !== false;
    };
    window.addEventListener("online", atualizarRede);
    window.addEventListener("offline", atualizarRede);
    atualizarRede();

    window.addEventListener("beforeinstallprompt", (ev) => {
      ev.preventDefault();
      instalacao = ev;
      // Só mostra o botão: re-renderizar aqui apagaria o que a pessoa estava preenchendo.
      const botaoInstalar = document.getElementById("btn-instalar");
      if (botaoInstalar) botaoInstalar.hidden = false;
    });

    if ("serviceWorker" in navigator && /^https?:$/.test(window.location.protocol)) {
      navigator.serviceWorker
        .register("sw.js")
        .then((reg) => {
          // Nova versão: avisa e só troca se o usuário aceitar (nunca recarrega sozinho).
          const oferecer = () => {
            if (!reg.waiting) return;
            SB.app.aviso("Nova versão do painel disponível.", {
              acao: "Atualizar",
              fn: () => {
                navigator.serviceWorker.addEventListener("controllerchange", () => window.location.reload());
                reg.waiting.postMessage("SKIP_WAITING");
              }
            });
          };
          reg.addEventListener("updatefound", () => {
            const novo = reg.installing;
            if (!novo) return;
            novo.addEventListener("statechange", () => {
              if (novo.state === "installed" && navigator.serviceWorker.controller) oferecer();
            });
          });
          oferecer();
        })
        .catch(() => {
          // sem service worker o app segue funcionando; só não fica offline
        });
    }

    SB_APP.render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
