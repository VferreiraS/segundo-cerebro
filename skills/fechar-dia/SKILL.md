---
name: fechar-dia
description: Registra o resumo do dia em diario/ e o passo para amanhã, a partir do que o usuário contar.
---

# Fechar o dia

## Quando usar

No fim do dia, quando o usuário diz "fechar o dia" ou pede para registrar como foi.

## Passos

1. Pergunte em no máximo duas perguntas: o que aconteceu e qual é o passo para amanhã. Se o usuário já respondeu, não pergunte de novo.
2. Crie ou atualize `diario/AAAA-MM-DD.md` usando `diario/_modelo-dia.md` como forma.
3. Registre o passo para amanhã como uma ação só, concreta.
4. Se houver pendência tocada no dia, cite-a com `[[...]]`.
5. Confirme em uma linha: "Dia registrado."

## Não faça

- Não resuma além do que o usuário disse.
- Não invente fatos sobre o dia.
