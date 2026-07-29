# ADR 006 — Polling simples

## Decisão

Não usar Step Functions. A tela consulta a API enquanto o BDA processa e recebe o JSON quando o job termina; DynamoDB on-demand mantém o status e o resultado por 7 dias.

## Consequência

Se a pessoa fechar a tela, ela pode voltar dentro de 7 dias e consultar o resultado pelo `documentId`. Processamentos independentes de uma tela ainda ficam fora da PoC.
