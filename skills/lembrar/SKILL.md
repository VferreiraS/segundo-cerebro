---
name: lembrar
description: Grava um fato, preferência, decisão ou pendência nova em memoria/, em bloco com ID estável, depois de checar duplicata e conflito.
---

# Lembrar

## Quando usar

Quando o usuário diz "lembra que…", "guarda isso", ou quando surge na conversa um fato, preferência ou decisão nova que vale para o futuro.

## Passos

1. Procure em `memoria/` (os quatro arquivos) se já existe memória igual ou parecida. Se existir igual, reforce (`revisada:`) em vez de criar outra.
2. Se a nova contradiz uma antiga, não edite a antiga em silêncio: crie a nova com `substitui: mem-…` e marque a antiga como `status: substituída`.
3. Escolha o arquivo: preferência → `preferencias.md`; decisão → `decisoes.md`; pendência → `pendencias.md`; aprendizado → `aprendizados.md`.
4. Crie o bloco com um ID novo (`mem-AAAA-NNN`, o próximo número livre, nunca reusado), fonte, confiança e datas.
5. Confirme em uma linha: o que guardou, em qual arquivo, com qual ID.

## Não faça

- Não grave inferência como fato. Se não foi o usuário que disse, a confiança é `baixa` e o texto leva `a confirmar`.
- Não grave dado de terceiro, segredo (senha, token, chave, dado bancário) nem dado privado. Dado privado vai para `pessoal/` só com pedido explícito, ou não é gravado.
- Não renumere nem reaproveite um ID.
