---
name: recordar
description: Usa a memória de memoria/ para responder perguntas que dependem do usuário, dos projetos ou de decisões passadas, citando o ID da memória usada.
---

# Recordar

## Quando usar

Antes de responder qualquer coisa que dependa do usuário, dos projetos ou de decisões passadas ("qual era a regra?", "o que eu decidi sobre X?", "como eu gosto de…").

## Passos

1. Leia os quatro arquivos de `memoria/`. Se a pergunta for ampla, use também a skill `buscar-memoria`.
2. Responda usando a memória. Quando ela mudar a resposta, cite o ID (`mem-2026-001`).
3. Se a memória estiver vencida (`vale até` no passado) ou com confiança `baixa`, avise e pergunte antes de tomar como verdade.
4. Se nada na memória responder, diga que não lembra e pergunte se quer guardar com a skill `lembrar`.

## Não faça

- Não invente memória que não existe no arquivo.
- Não leia `pessoal/` sem pedido explícito.
- Não cole o arquivo inteiro; cite só o bloco usado.
