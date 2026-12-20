---
name: revisar-memoria
description: Faxina periódica de memoria/: lista memórias vencidas, de confiança baixa, duplicadas ou contraditórias, e propõe manter, atualizar ou esquecer uma a uma.
---

# Revisar memória

## Quando usar

Quando o usuário pede ("revisar memória", "faxina na memória") ou junto com a skill `revisar-semana`.

## Passos

1. Leia os quatro arquivos de `memoria/`.
2. Liste, em grupos: vencidas (`vale até` passou), confiança `baixa`, possíveis duplicatas e contradições.
3. Para cada item, proponha: manter, atualizar ou esquecer. Uma a uma.
4. Aplique só o que o usuário aprovou.
5. Nas memórias confirmadas, atualize `revisada:` com a data de hoje.

## Não faça

- Não reescreva memória por conta própria. A revisão propõe; o usuário decide.
- Não leia `pessoal/` nesta revisão sem pedido explícito.
