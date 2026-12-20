/*
 * Captura rápida: um toque, salva na inbox local. Link vira tipo "link";
 * data citada (dd/mm) vira SUGESTÃO tocável de pendência, nunca aplicada sozinha.
 */
(function () {
  window.SB ??= {};
  const SB = window.SB;

  const URL_SOZINHA = /^https?:\/\/\S+$/i;
  const DATA_CITADA = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/;

  /** Detecta tipo e possíveis datas do texto. */
  SB.captura = {
    detectar(texto) {
      const primeira = String(texto || "").trim().split(/\n/)[0] || "";
      const tipo = URL_SOZINHA.test(primeira) ? "link" : "captura";
      const sugestao = [];
      const m = DATA_CITADA.exec(String(texto || ""));
      if (m) {
        const dia = Number(m[1]);
        const mes = Number(m[2]);
        const hoje = new Date();
        let ano = m[3] ? Number(m[3]) : hoje.getFullYear();
        if (!m[3] && new Date(ano, mes - 1, dia) < new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) ano += 1;
        if (dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12) {
          const iso = `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
          sugestao.push(iso);
        }
      }
      return { tipo, sugestao };
    },

    /** Título curto: primeira linha, ou o endereço do link sem o esquema. */
    tituloDe(texto, tipo) {
      const primeira = String(texto || "").trim().split(/\n/)[0] || "";
      if (tipo === "link") {
        try {
          const url = new URL(primeira);
          return SB.limpar(`${url.hostname}${url.pathname}`.replace(/\/$/, ""), 80) || "Link";
        } catch {
          return "Link";
        }
      }
      const limpo = SB.limpar(primeira, 300).trim();
      return limpo.length > 80 ? `${limpo.slice(0, 79).trimEnd()}…` : limpo || "Captura sem título";
    },

    /** Grava na inbox (processada: false). Devolve a nota criada. */
    guardar({ texto, projeto, tipo }) {
      const limpo = SB.limpar(String(texto || ""), 200000).trim();
      if (!limpo) return null;
      const detectado = SB.captura.detectar(limpo);
      const tipoFinal = tipo || detectado.tipo;
      return SB.store.criar({
        tipo: tipoFinal,
        titulo: SB.captura.tituloDe(limpo, tipoFinal),
        corpo: limpo,
        projeto: projeto || "",
        tags: ["inbox"],
        processada: false
      });
    },

    /** Abre o diálogo de captura (um toque em qualquer tela). */
    abrir(preset) {
      const dlg = document.getElementById("dlg-captura");
      const existente = dlg.querySelector("form");
      if (existente) existente.remove();

      const campoTexto = SB.el("textarea", {
        id: "cap-texto",
        rows: "6",
        required: true,
        "aria-describedby": "cap-tipo",
        placeholder: "Uma ideia, um link ou um lembrete…"
      });
      const seletorProjeto = SB.el(
        "select",
        { id: "cap-projeto", "aria-label": "Projeto (opcional)" },
        SB.el("option", { value: "", text: "Sem projeto" }),
        SB.store.projetos().map((p) => SB.el("option", { value: p.id, text: p.nome }))
      );
      if (preset?.projeto) seletorProjeto.value = preset.projeto;

      const tipoAviso = SB.el("p", { id: "cap-tipo", class: "meta", "aria-live": "polite" }, "Tipo: captura para a inbox");
      const areaSugestao = SB.el("div", { id: "cap-sugestao" });

      const atualizarDeteccao = () => {
        const d = SB.captura.detectar(campoTexto.value);
        tipoAviso.textContent = d.tipo === "link" ? "Tipo detectado: link" : "Tipo: captura para a inbox";
        areaSugestao.replaceChildren();
        for (const iso of d.sugestao) {
          areaSugestao.append(
            SB.el(
              "button",
              {
                type: "button",
                class: "btn btn-chip",
                onclick: () => {
                  SB.store.criar({
                    tipo: "pendencia",
                    titulo: SB.captura.tituloDe(campoTexto.value, "captura"),
                    corpo: campoTexto.value.trim(),
                    projeto: seletorProjeto.value,
                    prazo: iso,
                    status: "aberta",
                    processada: true,
                    tags: []
                  });
                  SB.app.aviso(`Pendência criada para ${SB.fmtDia(iso)}.`);
                  dlg.close();
                }
              },
              `Criar pendência para ${SB.fmtDia(iso)}?`
            )
          );
        }
      };
      campoTexto.addEventListener("input", atualizarDeteccao);

      const form = SB.el(
        "form",
        {
          method: "dialog",
          class: "captura-form",
          onsubmit: (ev) => {
            ev.preventDefault();
            const nota = SB.captura.guardar({ texto: campoTexto.value, projeto: seletorProjeto.value });
            if (!nota) {
              campoTexto.focus();
              return;
            }
            dlg.close();
            SB.app.aviso("Na inbox ✓", { acao: "Ver inbox", rota: "#/captura" });
          }
        },
        SB.el("h2", { class: "dlg-titulo", text: "Capturar" }),
        SB.el("label", { for: "cap-texto", class: "rotulo", text: "O que você quer guardar?" }),
        campoTexto,
        tipoAviso,
        areaSugestao,
        SB.el("label", { for: "cap-projeto", class: "rotulo", text: "Projeto" }),
        seletorProjeto,
        SB.el(
          "div",
          { class: "acoes-dlg" },
          SB.el("button", { type: "button", class: "btn", onclick: () => dlg.close(), text: "Cancelar" }),
          SB.el("button", { type: "submit", class: "btn btn-primario", text: "Guardar" })
        )
      );

      // Ctrl/Cmd+Enter guarda; Esc com texto pede confirmação.
      campoTexto.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) {
          ev.preventDefault();
          form.requestSubmit();
        }
      });
      dlg.oncancel = (ev) => {
        if (campoTexto.value.trim() && !window.confirm("Descartar o texto desta captura?")) ev.preventDefault();
      };

      dlg.append(form);
      dlg.showModal();
      campoTexto.focus();
    }
  };
})();
