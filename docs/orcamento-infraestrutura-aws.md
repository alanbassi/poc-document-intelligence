# Orçamento da infraestrutura AWS — PoC simples

## Resumo

O custo fixo aproximado com os recursos parados é **US$ 1/mês (cerca de R$ 5,10)**, referente a uma chave KMS gerenciada pela empresa. Não há banco de dados, servidores permanentes ou componentes de orquestração.

O custo principal é o BDA, cobrado por página ou imagem processada. Como referência, um Custom Output com até 30 campos custa cerca de **US$ 0,04 por unidade processada**.

| Arquivo | BDA | Referência em reais* |
|---|---:|---:|
| Imagem ou PDF de 1 página | US$ 0,04 | ~R$ 0,20 |
| PDF de 2 páginas | US$ 0,08 | ~R$ 0,41 |

\*Simulação com US$ 1 = R$ 5,10; impostos e câmbio não incluídos.

## Exemplos por volume

Os valores abaixo consideram somente a parte relevante da PoC: a leitura no BDA. S3, CloudFront, API Gateway, Lambda e DynamoDB permanecem residuais para esse volume.

| Volume mensal | Arquivos de 1 página ou imagem | PDFs de 2 páginas |
|---|---:|---:|
| 100 arquivos | ~US$ 4,00 / R$ 20,40 | ~US$ 8,00 / R$ 40,80 |
| 1.000 arquivos | ~US$ 40,00 / R$ 204,00 | ~US$ 80,00 / R$ 408,00 |

## Recursos da PoC

| Recurso | Uso | Custo esperado |
|---|---|---|
| Amazon S3 | Arquivo enviado, saída do BDA e arquivos da tela | Muito baixo. |
| Amazon CloudFront | Entrega segura e rápida da SPA a partir do S3 privado | Sem custo fixo relevante; custo por uso ou plano gratuito. |
| API Gateway HTTP API | Rotas da tela para a Lambda | Muito baixo. |
| AWS Lambda | Iniciar e consultar o BDA | Muito baixo. |
| Amazon DynamoDB on-demand | Status, identificador do job e JSON final | Centavos neste volume; sem custo fixo. |
| Bedrock Data Automation | Ler e estruturar o PDF | Principal custo. |
| AWS KMS | Criptografia dos arquivos sensíveis no S3 | US$ 1/mês pela chave; uso dentro do Free Tier esperado na PoC. |

## Controles simples

- Limite de duas páginas por PDF; imagens contam como um único documento visual.
- Exclusão automática do arquivo enviado e resultado bruto após 7 dias.
- TTL de 7 dias no DynamoDB para status e JSON final.
- Sem reprocessar o mesmo arquivo sem ação explícita do testador.
- Criptografia SSE-KMS em repouso, com uma chave KMS gerenciada pela empresa.

O BDA pode processar dados em regiões dos Estados Unidos. Antes de usar documentos reais, é necessária avaliação formal de LGPD e transferência internacional de dados.

## Fonte

- [Preços do Amazon Bedrock](https://aws.amazon.com/bedrock/pricing/)
