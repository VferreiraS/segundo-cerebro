# Segundo Cérebro

Um painel pessoal, visual e offline para guardar o que eu penso, faço e decido, sem depender de nenhum serviço.

Eu fiz isso para ter um lugar só onde ficam as ideias que ainda não viraram nada, o que está em aberto, as decisões que tomei, o que aconteceu no dia e o que eu quero que a IA lembre de mim. Tudo fica no meu aparelho.

Esta é a **versão 4.1, com abertura full-bleed e atividades ao vivo**: o dashboard mostra os trabalhos da equipe andando de verdade (projeto, etapa, progresso e última atualização), lendo um feed público sanitizado (`atividades.json`) que se atualiza sozinho a cada 30 segundos, sem recarregar a página. O feed só traz nome genérico do projeto, etapa resumida, percentual e horário — nada privado. A v3 trouxe: além da memória de IA, o painel ganhou uma equipe de **6 agentes locais** (Capturador, Classificador, Conector, Revisor, Registrador e Resumidor), fluxo ao vivo **CAPTURAR → CLASSIFICAR → CONECTAR → REVISAR → REGISTRAR**, métricas, gráfico de evolução, registro de cada ação com o motivo, revisão espaçada e a **vitrine dos meus projetos**. Quem já usava a v2 não perde nada: o schema continua 2 e os campos novos são opcionais. Cache do app: `sb-v8`.

Publicado em: https://vferreiras.github.io/segundo-cerebro/

**Abertura v4.1** (padrão do vídeo @buzzep.ia, sem login inventado — não há conta): entrada única com arte full-bleed animada (rede de pontos), menos texto e sem caixa branca; botão principal primeiro (“Entrar no painel” ou “Continuar em …” com a etiqueta **“Último uso”** guardada só neste aparelho), “Capturar uma ideia” embaixo e rodapé com Privacidade/Termos. Feito pela equipe na hora (Claude Code com plano encerrado), registrado para revisão do Claude quando voltar.

## Vitrine conectada (arquitetura)

O site público é **vitrine + painel local**: mostra os projetos (StoK, KasKo, Galeria do casal, Aurora Player, Fato Gerado, New Life em demonstração) com status e links, apresenta o JÚNIOR e a equipe de montagem, e **não contém memória privada** — os dados do painel ficam só no aparelho de quem abre.

A **conexão de verdade** com o JÚNIOR e a equipe de montagem mora no espaço **“Segundo Cérebro — Vitrine”**, dentro do app Muse: lá a demanda é enviada, executada pela equipe e respondida no próprio espaço, pelas ações do espaço. Site público não recebe demanda nem expõe dado pessoal; demanda e resposta ficam no app.

## Primeiro uso com as minhas memórias

Os exemplos da primeira abertura são fictícios. Para usar de verdade:

1. **Instale antes de importar.** No iPhone, Safari → Compartilhar → Adicionar à Tela de Início. Abra pelo ícone instalado. No iPhone, o Safari e o app instalado guardam os dados separados, então importar primeiro no Safari pode deixar tudo de fora da tela inicial.
2. **Importe o arquivo de memórias** em Configurações → Importar. Confira a prévia e toque em "Mesclar". Nada é apagado.
3. **Apague os exemplos** em Configurações → Exemplos → "Apagar exemplos". A faixa "Dados de exemplo" some.

O arquivo de memórias é pessoal: ele não vai para o repositório.

## Como abrir

Há duas formas:

1. **Direto no navegador:** abra o arquivo `index.html` (duplo clique). Funciona por `file://`, sem servidor.
2. **Com servidor local** (recomendado para instalar como app): na pasta do projeto, rode `python3 -m http.server 8080` e abra `http://localhost:8080`.

Depois da primeira abertura, o painel funciona sem internet (o service worker guarda os arquivos). Para instalar no celular ou no computador, use a opção "Instalar como app" em Configurações, ou o menu do navegador. Ao trocar de versão, o cache muda de nome (`sb-v8`). Quando a nova versão estiver pronta no aparelho, o painel avisa "Nova versão do painel disponível": é só tocar em "Atualizar" (ele nunca recarrega sozinho no meio de uma edição).

## O que tem

- **Início:** dashboard com 6 agentes online, métricas vivas, gráfico de evolução, fluxo ao vivo, perguntar ao cérebro com fontes, revisão espaçada, registro com motivo, vitrine dos projetos, o que é para hoje, captura inteligente, projetos, recentes e mini-grafo.
- **Captura inteligente:** colo texto/link/ideia e a equipe classifica tipo/tags/pessoas/projeto/data, detecta duplicada (reforça em vez de duplicar), conecta com itens parecidos e registra o motivo de cada ação. Voz é opcional e avisa antes: o reconhecimento do navegador pode processar o áudio fora do aparelho.
- **Revisão espaçada:** memória fraca ou vencida volta para revisar; “Lembrei” sobe a força e espaça (1, 3, 7, 15, 30, 60 dias), “Esqueci” desce a força e volta amanhã.
- **Captura:** um toque e a ideia cai na caixa de entrada. Depois eu organizo: vira nota, pendência ou decisão.
- **Busca:** encontra notas, projetos, decisões, pendências, diário, capturas e memórias. Ignora acentos.
- **Pendências:** agrupadas em Hoje, Esta semana, Depois.
- **Decisões:** registro do que decidi e por quê, com o selo DECISÃO.
- **Memória:** o que eu quero que a IA lembre de mim. Veja a seção "Memória de IA".
- **Diário:** o resumo de cada dia e o passo para o dia seguinte ("fechar o dia").
- **Grafo:** as ligações entre notas, com filtros por tipo. Há também uma lista acessível equivalente.
- **Projetos:** StoK, KasKo, Fato Gerado e Galeria de fotos (exemplo neutro), cada um com seus itens. Nenhum nome pessoal vai no shell público; projetos reais entram só pelos dados guardados no aparelho.
- **Configurações:** exportar, importar, copiar resumo para o Claude e apagar.

Os exemplos que aparecem na primeira abertura são fictícios e estão marcados como tal. Dá para apagá-los com um botão.

## Memória de IA

A memória é uma lista de coisas que eu quero que o painel e o Claude saibam sobre mim e sobre os projetos: fatos, preferências, decisões, pessoas, projetos e rotinas. Cada uma tem um texto curto, um tipo, uma confiança, uma origem e uma camada de privacidade.

- **Lembrar disso:** botão no topo da tela Memória. Escrevo a frase, escolho o tipo e guardo. Enter guarda; Shift+Enter quebra a linha. Se eu escrever algo que já existe, o painel só reforça a memória que já estava lá.
- **Linha do tempo:** as memórias aparecem em Hoje, Esta semana e Antes. Cada cartão mostra o tipo, quando foi criada, quantas vezes foi usada, a origem (quando houver) e a força (de 1 a 5, ou Fixada).
- **Força:** uma memória que não é reforçada e não é usada há muito tempo enfraquece e aparece como "Enfraquecendo". Ela não some sozinha: eu reforço, fixo, edito ou deixo ir. Memória fixada não enfraquece.
- **Perguntar à memória:** escrevo uma pergunta ("o que eu decidi sobre o preço?") e o painel responde só com o que está guardado, citando cada fonte. Se não tiver nada, diz "Não lembro disso ainda" e me oferece guardar a pergunta como captura. Nada é inventado, e a busca roda aqui mesmo, sem API.
- **Isso mesmo / Não é isso:** em cada resposta, confirmo ou desminto a memória. "Não é isso" baixa a confiança dela um pouco.
- **Esquecer:** a memória sai da lista e deixa de ser usada. Tenho 10 segundos para desfazer. Depois, ela fica na aba "Esquecidas", de onde dá para restaurar ou apagar de vez.
- **Apagar de vez:** pede confirmação, com o botão Cancelar já focado, e não tem desfazer.

Limites que eu sei que existem:

- Esquecer não apaga backups. Um JSON exportado antes ainda tem a memória. O painel avisa isso ao esquecer.
- Memória não entra no grafo de notas. Ela entra na busca e nas respostas da tela Memória.
- Os exemplos de memória são fictícios, têm a marca "EXEMPLO" e somem com "Apagar exemplos".

### Privacidade da memória

- Cada memória tem uma **camada**: `pessoal`, `projetos` ou `publico`. Memória de pessoa, de preferência e de rotina fica em `pessoal`; memória com projeto fica em `projetos`. Nada passa para `publico` sozinho: só quando eu marcar.
- **Exportar sem a camada pessoal** (em Configurações) gera um backup JSON sem memórias pessoais e sem notas de pessoas. Use esse para compartilhar algo.
- Memória não sai do aparelho: sem API, sem sincronização, sem telemetria.

### Skills do Claude para a memória

No kit em Markdown, a pasta `memoria/` (preferências, decisões, pendências e aprendizados) é lida pelo Claude com quatro skills:

- `lembrar`: grava uma memória nova com ID estável.
- `recordar`: usa a memória na resposta e cita o ID.
- `esquecer`: apaga ou marca como esquecida, só depois de mostrar o bloco.
- `revisar-memoria`: faxina periódica, que propõe e não decide sozinha.

As regras estão na seção "Memória de IA" do `CLAUDE.md`.

## Privacidade

- Nenhum dado sai do aparelho. Não há servidor, conta, rastreador, CDN nem API.
- Os dados ficam no `localStorage` do navegador deste aparelho.
- Não há dado pessoal real no código. Meu conteúdo real entra só por importação de um arquivo que eu mesmo escolho.
- Os arquivos exportados contêm tudo, inclusive o que é privado. Eu guardo com cuidado.

## Backup e importação

- **Exportar backup (JSON):** gera `segundo-cerebro-AAAA-MM-DD.json` com todas as notas e memórias. Este é o formato completo.
- **Exportar sem a camada pessoal (JSON):** gera `segundo-cerebro-sem-pessoal-AAAA-MM-DD.json`, sem a parte privada.
- **Exportar Markdown:** gera um único `.md` com frontmatter em cada nota e em cada memória (as memórias têm `colecao: "memoria"`), separado por `<!-- fim-nota -->`.
- **Importar:** antes de importar, o painel mostra uma prévia (quantas notas e memórias são novas, quantas são mais recentes). O padrão é **mesclar**: nada é apagado. Substituir só aparece para JSON e pede confirmação. Backups da v1 (schema 1) continuam importando, sem memórias.

Mantenho backups periódicos. Limpar os dados do navegador apaga tudo deste aparelho.

## Migração da v1

Na primeira gravação com a v2, o painel guarda uma cópia intacta dos dados antigos em `sb:dados:v1:pre-memoria` (só uma vez). Se algo der errado, essa cópia é o caminho de volta.

## Kit em Markdown

A pasta do projeto também funciona como base de conhecimento em texto puro:

- `CLAUDE.md` e `AGENTS.md`: as regras de trabalho para o Claude.
- `INDICE.md`: mapa das pastas.
- `publico/`, `projetos/`: o que pode ser compartilhado.
- `pessoal/`: fica fora do repositório por um `.gitignore` próprio.
- `inbox/`, `memoria/`, `diario/`, `conhecimento/`, `arquivo/`: fora do repositório pelo `.gitignore` da raiz.
- `skills/`: instruções de tarefas recorrentes (captura, revisão da inbox, busca, fechar o dia, revisar a semana, lembrar, recordar, esquecer, revisar memória).

## Desenvolvimento e verificação

Dependências de desenvolvimento só servem para testar; o painel em si não precisa delas.

```sh
npm install --ignore-scripts
npm run quality      # lint (Biome, ESLint), CSS (Stylelint), HTML (HTMLHint)
npm run a11y         # Playwright + axe nas telas principais, mais os testes de fluxo
npm run test:e2e     # todos os testes Playwright, incluindo os da memória (memoria.spec.mjs)
```

Ainda não rodei o Semgrep (`npm run security`) nem o Lighthouse CI (`npm run lighthouse`) neste aparelho. Os resultados desta versão estão no relatório de entrega, não aqui.

## Estrutura

```
index.html        casca do app (CSP, rota, dialogs)
css/app.css       tema escuro, layout responsivo, movimento reduzido
js/               módulos clássicos (sem build), em ordem de carregamento no index.html
                  store.js (dados, schema 2), memoria.js (recall e força), views-memoria.js (tela Memória)
sw.js             cache offline versionado (sb-v3)
manifest.webmanifest, icons/icon.svg   instalação como app (ícone em SVG)
quality-tests/    testes Playwright (a11y, fluxos, memória)
```

## Próximos passos

- Testar em iPhone e Android reais.
- Publicar no GitHub Pages (link no topo) e testar a instalação em iPhone e Android reais.
- Automatizar o backup.
- Sincronização entre aparelhos (hoje não existe, de propósito).
