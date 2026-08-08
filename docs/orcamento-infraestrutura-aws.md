# Orçamento da infraestrutura AWS — PoC simples

## Resumo

O custo fixo estimado com os recursos parados é **US$ 1/mês**, referente a uma chave KMS gerenciada pela empresa. Em reais, isso fica aproximadamente entre **R$ 5 e R$ 6**, antes de IOF, impostos e variação cambial. Há um DynamoDB on-demand, mas não há servidores permanentes nem componentes de orquestração.

O custo principal é o BDA, cobrado por página ou imagem processada. Os Blueprints desta PoC possuem **45 campos**. No Custom Output, os 15 campos acima de 30 acrescentam **US$ 0,0075** por página ou imagem processada.

| Arquivo | BDA | Referência em reais* |
|---|---:|---:|
| Imagem PNG/JPG/JPEG | US$ 0,0125 por imagem | ~R$ 0,07 |
| PDF de 1 página | US$ 0,0475 | ~R$ 0,26 |
| PDF de 2 páginas | US$ 0,095 | ~R$ 0,52 |

\*Simulação simples com US$ 1 = R$ 5,50; impostos, IOF e câmbio da fatura não incluídos.

## Exemplos por volume

Os valores abaixo consideram somente a parte relevante da PoC: a leitura no BDA. S3, CloudFront, API Gateway, Lambda e DynamoDB permanecem residuais para esse volume.

| Volume mensal | Imagens | PDFs de 1 página | PDFs de 2 páginas |
|---|---:|---:|
| 100 arquivos | ~US$ 1,25 / R$ 6,88 | ~US$ 4,75 / R$ 26,13 | ~US$ 9,50 / R$ 52,25 |
| 1.000 arquivos | ~US$ 12,50 / R$ 68,75 | ~US$ 47,50 / R$ 261,25 | ~US$ 95,00 / R$ 522,50 |

## Recursos da PoC

| Recurso | Uso | Custo esperado |
|---|---|---|
| Amazon S3 | Arquivo enviado, saída do BDA e arquivos da tela | Muito baixo. |
| Amazon CloudFront | Entrega segura e rápida da SPA a partir do S3 privado | Sem custo fixo na configuração atual; cobrança depende do plano/uso selecionado na conta. |
| API Gateway HTTP API | Rotas da tela para a Lambda | Sem custo fixo; HTTP API é cobrada por requisição e é residual neste volume. |
| AWS Lambda | Iniciar e consultar o BDA | Sem custo fixo; cobrança por requisição e duração, residual neste volume. |
| Amazon DynamoDB on-demand | Status, identificador do job e JSON final | Centavos neste volume; sem custo fixo. |
| Bedrock Data Automation | Ler e estruturar PDFs e imagens | Principal custo variável: US$ 0,0475/página PDF ou US$ 0,0125/imagem nesta PoC. |
| AWS KMS | Criptografia dos arquivos sensíveis no S3 | US$ 1/mês pela chave; uso dentro do Free Tier esperado na PoC. |

## Controles simples

- Limite de cinco páginas por PDF; imagens contam como um único documento visual.
- Exclusão automática do arquivo enviado e resultado bruto após 7 dias.
- TTL de 7 dias no DynamoDB para status e JSON final.
- Sem reprocessar o mesmo arquivo sem ação explícita do testador.
- Criptografia SSE-KMS em repouso, com uma chave KMS gerenciada pela empresa.

O BDA pode processar dados em regiões dos Estados Unidos. Antes de usar documentos reais, é necessária avaliação formal de LGPD e transferência internacional de dados.

## Fonte

- [Preços do Amazon Bedrock](https://aws.amazon.com/bedrock/pricing/)
- [Preços do AWS KMS](https://aws.amazon.com/kms/pricing/)
- [Preços do Amazon API Gateway](https://aws.amazon.com/api-gateway/pricing/)
- [Preços do Amazon DynamoDB](https://aws.amazon.com/dynamodb/pricing/)
- [Preços do Amazon CloudFront](https://aws.amazon.com/cloudfront/pricing/)
