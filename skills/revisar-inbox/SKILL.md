---
name: revisar-inbox
description: Percorre as capturas em inbox/ e propõe o destino de cada uma (nota, pendência, decisão, arquivo).
---

# Revisar a inbox

## Quando usar

Quando o usuário pede para organizar a inbox, ou quando há muitas capturas acumuladas.

## Passos

1. Liste os arquivos de `inbox/`, do mais antigo para o mais novo.
2. Para cada captura, proponha um destino e espere a confirmação do usuário:
   - **nota** em `conhecimento/`, se for algo para lembrar;
   - **pendência** em `memoria/pendencias.md`, se tiver ação;
   - **decisão** em `memoria/decisoes.md`, se alguém decidiu algo;
   - **arquivo** em `arquivo/`, se não serve mais.
3. Depois da confirmação, mova ou reescreva o conteúdo no destino escolhido.
4. Ao final, diga quantas capturas foram organizadas e quantas restaram.

## Não faça

- Não mova nada sem confirmação.
- Não apague capturas; mova para `arquivo/`.
