# Revisão para o Claude — Segundo Cérebro v3 (24/12/2026)

Claude Code estava com o plano encerrado; a v3 foi feita na hora pelos 20 agentes + equipe de montagem, para revisão quando ele voltar.

## O que entrou
- Dashboard estilo Astra: 6 agentes online (Capturador, Classificador, Conector, Revisor, Registrador, Resumidor), relógio de sessão, métricas vivas, gráfico SVG de evolução (14 dias).
- LIVE FLOW animado CAPTURAR → CLASSIFICAR → CONECTAR → REVISAR → REGISTRAR, acendendo por etapa real; reduced-motion sem animação.
- Captura inteligente local determinística (`js/agentes.js`): tipo/tags/entidades/projeto/data, dedupe por similaridade (reforça, não duplica), conexões criadas, memória automática quando é preferência/decisão/rotina/pessoa/projeto/fato curto.
- Perguntar ao cérebro na home com fontes clicáveis (recall existente, sinônimos ampliados), sem inventar.
- Revisão espaçada funcional: campos novos opcionais na memória (`revisoes`, `esquecimentos`, `ultimaRevisaoEm`, `proximaRevisaoEm`, `ajusteForca`), força sobe/desce.
- Registro de ações com motivo (`registro` no schema 2, teto 1000), exportado no backup JSON; fora do backup sem camada pessoal.
- Vitrine conectada: projetos reais com status/links, JÚNIOR + equipe apresentados, ponte para o espaço “Segundo Cérebro — Vitrine” no app Muse (conexão real pelas ações do espaço; site público sem memória privada).
- Correção de overflow mobile na grade de projetos (`minmax(0,1fr)`).
- Cache `sb-v6`, assets `?v=6`, pacote 3.0.0. Testes novos em `quality-tests/v3-agentes.spec.mjs`.

## Limite honesto
Inteligência 100% local e determinística (regras pt-BR + similaridade), sem nuvem, sem API paga e sem sincronização entre aparelhos. Voz usa o reconhecimento do navegador, que pode processar áudio fora do aparelho — por isso pede confirmação antes.


## v4.1 (27/12/2026) — abertura no padrão do vídeo @buzzep.ia

Feito pela equipe na hora (Claude Code com plano encerrado), registrado para revisão. Novo `js/abertura.js`: hero full-bleed animado no Início, entrada única, etiqueta "Último uso" local (`sb:ultimo-uso:v1`, última seção), rodapé Privacidade/Termos em diálogo. Feed de atividades e privacidade do site público intactos. Cache `sb-v8`, assets `?v=8`, teste novo `quality-tests/abertura.spec.mjs`.
