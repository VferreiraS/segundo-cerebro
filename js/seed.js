/*
 * Dados de EXEMPLO — 100% fictícios. Nenhum nome, e-mail, projeto real ou fato pessoal.
 * Tudo aqui tem exemplo: true e pode ser apagado pelo botão "Apagar exemplos".
 * prazo / data usam deslocamento em dias a partir de hoje (ex.: 0 = hoje, 1 = amanhã, -2 = anteontem).
 */
window.SB_SEED = {
  notas: [
    {
      id: "ex-nota-organizar",
      tipo: "nota",
      titulo: "Exemplo: como organizar o segundo cérebro",
      corpo:
        "Exemplo fictício. Capturar primeiro, organizar depois.\n\nLigar ideias com [[Exemplo: ideia de alerta de estoque]] e registrar escolhas em [[Exemplo: usar arquivos simples]].",
      projeto: "",
      tags: ["exemplo", "método"],
      links: ["ex-nota-alerta"],
      criadaDias: -6,
      atualizadaDias: -2,
      processada: true
    },
    {
      id: "ex-nota-alerta",
      tipo: "nota",
      titulo: "Exemplo: ideia de alerta de estoque",
      corpo:
        "Avisar quando um item cruza o mínimo definido. Exemplo fictício para o grafo.\n\nPróximo passo: escrever três frases sobre o formato do aviso.",
      projeto: "stok",
      tags: ["exemplo", "ideia"],
      links: ["ex-pend-revisar-categorias"],
      criadaDias: -5,
      atualizadaDias: -1,
      processada: true
    },
    {
      id: "ex-decisao-arquivos",
      tipo: "decisao",
      titulo: "Exemplo: usar arquivos simples antes de banco",
      porque: "Reduzir custo e complexidade na primeira versão. Exemplo fictício.",
      corpo: "Decisão de exemplo para mostrar o registro de decisões.",
      projeto: "stok",
      tags: ["exemplo"],
      links: [],
      criadaDias: -20,
      atualizadaDias: -20,
      data: -20,
      substitui: "",
      substituidaPor: "",
      processada: true
    },
    {
      id: "ex-decisao-planilha-antiga",
      tipo: "decisao",
      titulo: "Exemplo: adiar integração com planilhas",
      porque: "Esperar validar o fluxo manual primeiro. Exemplo fictício.",
      corpo: "Decisão substituída de exemplo.",
      projeto: "kasko",
      tags: ["exemplo"],
      links: [],
      criadaDias: -40,
      atualizadaDias: -30,
      data: -40,
      substitui: "",
      substituidaPor: "ex-decisao-planilha-nova",
      processada: true
    },
    {
      id: "ex-decisao-planilha-nova",
      tipo: "decisao",
      titulo: "Exemplo: validar fluxo com planilha de teste",
      porque: "A planilha de teste mostrou o fluxo sem risco. Exemplo fictício.",
      corpo: "Decisão de exemplo que substitui a anterior.",
      projeto: "kasko",
      tags: ["exemplo"],
      links: ["ex-decisao-planilha-antiga"],
      criadaDias: -30,
      atualizadaDias: -30,
      data: -30,
      substitui: "ex-decisao-planilha-antiga",
      substituidaPor: "",
      processada: true
    },
    {
      id: "ex-pend-revisar-categorias",
      tipo: "pendencia",
      titulo: "Exemplo: revisar lista de categorias",
      corpo: "Pendência fictícia. Conferir se as categorias fazem sentido.",
      projeto: "stok",
      tags: ["exemplo"],
      links: [],
      criadaDias: -2,
      atualizadaDias: -2,
      status: "aberta",
      prazo: 0,
      horizonte: "hoje",
      processada: true
    },
    {
      id: "ex-pend-roteiro",
      tipo: "pendencia",
      titulo: "Exemplo: escrever roteiro de curiosidade",
      corpo: "Pendência fictícia para a semana.",
      projeto: "fato-gerado",
      tags: ["exemplo"],
      links: ["ex-nota-formato-video"],
      criadaDias: -3,
      atualizadaDias: -3,
      status: "aberta",
      prazo: 2,
      horizonte: "",
      processada: true
    },
    {
      id: "ex-pend-fotos",
      tipo: "pendencia",
      titulo: "Exemplo: escolher fotos para o álbum",
      corpo: "Pendência fictícia para depois.",
      projeto: "galeria-lenara",
      tags: ["exemplo"],
      links: [],
      criadaDias: -4,
      atualizadaDias: -4,
      status: "aberta",
      prazo: 12,
      horizonte: "depois",
      processada: true
    },
    {
      id: "ex-pend-nome",
      tipo: "pendencia",
      titulo: "Exemplo: pensar em nome alternativo",
      corpo: "Pendência já concluída, de exemplo.",
      projeto: "",
      tags: ["exemplo"],
      links: [],
      criadaDias: -9,
      atualizadaDias: -1,
      status: "feita",
      prazo: "",
      horizonte: "",
      processada: true
    },
    {
      id: "ex-nota-formato-video",
      tipo: "nota",
      titulo: "Exemplo: formato de vídeo curto",
      corpo:
        "Exemplo fictício: abertura de três segundos, uma curiosidade, uma frase de fechamento.\n\nVer [[Exemplo: escrever roteiro de curiosidade]].",
      projeto: "fato-gerado",
      tags: ["exemplo", "formato"],
      links: [],
      criadaDias: -7,
      atualizadaDias: -3,
      processada: true
    },
    {
      id: "ex-diario-ontem",
      tipo: "diario",
      titulo: "Exemplo: diário de ontem",
      corpo: "Dia de exemplo. Testei a navegação e anotei duas ideias.",
      projeto: "",
      tags: ["exemplo"],
      links: [],
      criadaDias: -1,
      atualizadaDias: -1,
      data: -1,
      processada: true
    },
    {
      id: "ex-pessoa-contato",
      tipo: "pessoa",
      titulo: "Exemplo: pessoa de contato fictícia",
      corpo: "Pessoa inventada só para o grafo. Pessoas nascem privadas.",
      projeto: "kasko",
      tags: ["exemplo"],
      links: ["ex-decisao-planilha-nova"],
      criadaDias: -15,
      atualizadaDias: -15,
      processada: true
    },
    {
      id: "ex-link-referencia",
      tipo: "link",
      titulo: "Exemplo: link de referência",
      corpo: "https://example.com/\n\nLink de exemplo (domínio reservado).",
      projeto: "",
      tags: ["exemplo"],
      links: [],
      criadaDias: -8,
      atualizadaDias: -8,
      processada: true
    },
    {
      id: "ex-captura-ideia",
      tipo: "captura",
      titulo: "Exemplo: ideia solta na inbox",
      corpo: "Ideia de exemplo que ainda não foi organizada.",
      projeto: "",
      tags: ["exemplo", "inbox"],
      links: [],
      criadaDias: 0,
      atualizadaDias: 0,
      processada: false
    },
    {
      id: "ex-captura-antiga",
      tipo: "captura",
      titulo: "Exemplo: captura parada há dias",
      corpo: "Captura de exemplo parada na inbox há mais de uma semana.",
      projeto: "fato-gerado",
      tags: ["exemplo", "inbox"],
      links: [],
      criadaDias: -9,
      atualizadaDias: -9,
      processada: false
    }
  ],
  /** Uma memória de exemplo por tipo. Todas são fictícias (exemplo: true) e somem com "Apagar exemplos". */
  memorias: [
    {
      id: "ex-mem-fato",
      tipo: "fato",
      afirmacao: "Exemplo fictício: o computador de teste usa tema escuro.",
      detalhe: "Fato inventado só para mostrar a tela.",
      projeto: "",
      tags: ["exemplo"],
      reforcos: 2,
      criadaDias: -12
    },
    {
      id: "ex-mem-preferencia",
      tipo: "preferencia",
      afirmacao: "Exemplo fictício: prefere respostas curtas e diretas.",
      detalhe: "",
      projeto: "",
      tags: ["exemplo"],
      reforcos: 3,
      criadaDias: -9
    },
    {
      id: "ex-mem-decisao",
      tipo: "decisao",
      afirmacao: "Exemplo fictício: publicar só depois que os testes passarem.",
      detalhe: "Decisão de exemplo, sem motivo real.",
      projeto: "",
      tags: ["exemplo"],
      reforcos: 1,
      criadaDias: -20
    },
    {
      id: "ex-mem-pessoa",
      tipo: "pessoa",
      afirmacao: "Exemplo fictício: contato de teste prefere e-mail a ligação.",
      detalhe: "",
      projeto: "",
      tags: ["exemplo"],
      reforcos: 1,
      criadaDias: -15
    },
    {
      id: "ex-mem-projeto",
      tipo: "projeto",
      afirmacao: "Exemplo fictício: o projeto de teste ainda não cobra nada.",
      detalhe: "",
      projeto: "stok",
      tags: ["exemplo"],
      reforcos: 1,
      criadaDias: -5,
      fonte: { tipo: "exemplo", ref: "ex-nota-alerta" }
    },
    {
      id: "ex-mem-rotina",
      tipo: "rotina",
      afirmacao: "Exemplo fictício: revisa a inbox toda manhã.",
      detalhe: "",
      projeto: "",
      tags: ["exemplo"],
      reforcos: 1,
      fixada: true,
      criadaDias: -3
    }
  ]
};
