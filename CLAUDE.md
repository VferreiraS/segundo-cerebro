# CLAUDE.md — regras deste segundo cérebro

Este diretório é uma base de conhecimento em texto puro, usada junto com o painel `index.html`.

## Como trabalhar aqui

- Responda em português do Brasil, de forma direta.
- Antes de criar uma nota, procure se já existe uma sobre o assunto (`INDICE.md` e busca).
- Não invente dado pessoal. Quando faltar informação, pergunte ou deixe marcado como `a confirmar`.
- Exemplos são fictícios e devem vir marcados como exemplo.
- Nunca copie conteúdo de `pessoal/` para `publico/` ou `projetos/` sem pedido explícito.
- Nunca grave segredos (senhas, tokens, chaves, dados bancários) em nenhum arquivo.

## Pastas

| Pasta | Para quê | Pode ir para o repositório? |
|---|---|---|
| `inbox/` | capturas ainda não organizadas | não |
| `memoria/` | preferências, decisões, pendências e aprendizados | não |
| `diario/` | um arquivo por dia | não |
| `conhecimento/` | notas duradouras sobre temas | depende |
| `projetos/` | um arquivo por projeto | sim, se o projeto for público |
| `publico/` | textos que podem ser compartilhados | sim |
| `pessoal/` | tudo que é privado | nunca (tem `.gitignore` próprio) |
| `arquivo/` | o que saiu de uso, sem apagar | não |
| `skills/` | instruções de tarefas recorrentes | sim (são genéricas) |

## Formato das notas

Cada nota começa com frontmatter simples:

```yaml
---
titulo: Nome da nota
tipo: nota | pendencia | decisao | projeto | diario | captura
projeto: opcional
criada: AAAA-MM-DD
---
```

Use `[[Título de outra nota]]` para ligar notas. O painel reconhece esse formato.

## Memória de IA — consultar antes de responder

- Antes de responder qualquer coisa que dependa do usuário, dos projetos ou de decisões passadas, leia `memoria/` (preferencias, decisoes, pendencias, aprendizados): skill `recordar`.
- Fato, preferência ou decisão nova: grave com a skill `lembrar` e confirme em uma linha. Correção do usuário vence memória antiga: substitua, não acumule contradição.
- "Esquece" ou "apaga": skill `esquecer`, mostrando o bloco antes de remover.
- Memória vencida ou de confiança baixa: avise e pergunte; nunca trate inferência como fato.
- Faxina periódica: skill `revisar-memoria`.
- `pessoal/` só é lido com pedido explícito. Segredos nunca são gravados.

## Ao fechar uma tarefa

Registre em `memoria/pendencias.md` o que ficou em aberto e em `diario/` o que aconteceu no dia, se o usuário pedir.
