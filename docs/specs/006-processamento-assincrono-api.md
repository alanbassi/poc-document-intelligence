# Spec 006 — Processamento e espera

O BDA é assíncrono. Depois do upload, a API inicia o job e a tela consulta o resultado a cada poucos segundos.

```text
Anexar arquivo → BDA processa → ainda processando? consultar novamente → devolver JSON
```

Não haverá Step Functions, filas ou processamento em segundo plano independente da tela nesta PoC. O DynamoDB mantém o estado do job para que a tela possa ser recarregada e ainda consultar o resultado.
