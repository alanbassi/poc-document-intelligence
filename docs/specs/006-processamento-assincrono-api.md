# Spec 006 — Processamento e espera

O BDA é assíncrono. Depois do upload, a API inicia o job e a tela consulta o resultado a cada poucos segundos.

```text
Anexar arquivo → BDA processa → ainda processando? consultar novamente → devolver JSON
```

Não haverá Step Functions, filas ou processamento em segundo plano independente da tela nesta PoC. O DynamoDB mantém o estado do job para que a tela possa ser recarregada e ainda consultar o resultado.

## Rastreabilidade mínima

Para cada envio, o registro do DynamoDB guarda:

- `documentId`, status, código de erro técnico quando houver e JSON final;
- `fileName`: nome original informado no upload;
- `sourceKey`: caminho da cópia recebida no S3, no formato `uploads/{documentId}/source.{extensão}`;
- chaves normalizadas e identificadores de invocação do BDA, quando aplicáveis.

Esses metadados permitem localizar, com acesso autorizado à conta AWS, os arquivos dos casos que falharam e compará-los ao resultado para refinar o Blueprint. `sourceKey` e detalhes internos do S3 não são devolvidos pela API pública nem exibidos no front. Arquivo, registro do DynamoDB e saídas do BDA continuam sujeitos à retenção curta de 7 dias.
