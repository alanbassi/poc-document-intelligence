# Spec 007 — API Node.js/TypeScript e microarquitetura da Lambda

## Objetivo

Uma única Lambda recebe as ações da tela, gera a URL temporária de upload, inicia a extração no BDA e devolve o JSON final. Não há microserviços, framework web, ORM, fila ou camada de arquitetura complexa.

## Rotas mínimas

| Rota | Resultado |
|---|---|
| `POST /v1/documents` | Cria `documentId`, registra `UPLOAD_PENDING` e devolve URL temporária para enviar PDF, PNG ou JPG/JPEG. |
| `POST /v1/documents/{documentId}/complete` | Confirma o anexo, valida o arquivo e inicia o BDA. |
| `GET /v1/documents/{documentId}` | Devolve `UPLOAD_PENDING`, `PROCESSING`, `COMPLETED` com JSON, ou `FAILED` por falha técnica. |

O front guarda somente o `documentId`. A tela consulta a última rota a cada poucos segundos enquanto o estado for `PROCESSING`.

Quando `POC_ACCESS_KEY` estiver configurada, todas as rotas exigem o header `X-POC-Access-Key`. A chave é digitada pelo testador na tela e só é persistida localmente após uma extração bem-sucedida; ela nunca entra no bundle, logs, DynamoDB ou Terraform state. Chave ausente ou inválida recebe `401`.

## Estrutura interna

```text
src/
  handler.ts          # recebe API Gateway e direciona a rota
  document-service.ts # fluxo da importação e regras simples
  aws-clients.ts      # S3, DynamoDB e BDA via AWS SDK v3
  result-mapper.ts    # saída do BDA para o JSON público
  config.ts           # variáveis de ambiente e constantes
```

- `handler.ts` não contém regra de negócio: apenas lê método/caminho, chama o serviço e forma a resposta HTTP.
- `document-service.ts` concentra somente três funções: `createUpload`, `completeUpload` e `getDocument`.
- `aws-clients.ts` cria clientes reutilizáveis do AWS SDK v3. Não haverá repositórios, interfaces genéricas, injeção de dependência ou ORM.
- `result-mapper.ts` devolve apenas o contrato público da Spec 001 e usa `null` para campos não encontrados.
- `config.ts` falha no início se uma variável obrigatória não existir.

## Fluxo dentro da Lambda

```text
POST /documents
  → grava UPLOAD_PENDING no DynamoDB
  → gera URL pré-assinada do S3

POST /documents/{id}/complete
  → consulta o item no DynamoDB
  → valida tipo, tamanho e limite de páginas do arquivo no S3
  → InvokeDataAutomationAsync no BDA
  → grava PROCESSING + invocationArn no DynamoDB

GET /documents/{id}
  → lê o item no DynamoDB
  → se PROCESSING: GetDataAutomationStatus no BDA
  → se Success: lê saída no S3, mapeia JSON e grava COMPLETED
  → devolve status ou JSON final
```

O BDA devolve um `invocationArn` no início da execução; a consulta de status usa esse valor e aponta para a saída no S3 quando concluída. [Fluxo oficial da API BDA](https://docs.aws.amazon.com/bedrock/latest/userguide/bda-using-api.html)

## Dados no DynamoDB

Cada item usa `documentId` como chave primária e contém somente:

```json
{
  "documentId": "uuid",
  "status": "PROCESSING",
  "invocationArn": "arn:aws:bedrock:...",
  "sourceKey": "uploads/uuid/source",
  "result": null,
  "expiresAt": 1780000000
}
```

- Estados possíveis: `UPLOAD_PENDING`, `PROCESSING`, `COMPLETED` e `FAILED`.
- `result` armazena apenas o JSON público e pequeno; a saída bruta do BDA continua no S3.
- `expiresAt` ativa o TTL de 7 dias para excluir estado e JSON final.
- O `complete` é idempotente: se o documento já estiver em processamento ou concluído, a API devolve o estado atual sem iniciar uma nova cobrança no BDA.

## Validação e erros

- Aceitar `application/pdf`, `image/png` e `image/jpeg`.
- PDF: até cinco páginas; imagens: uma imagem. A checagem de páginas de PDF usa uma única biblioteca leve (`pdf-lib`) dentro do serviço.
- Falhas de arquivo, S3 ou BDA retornam `FAILED` com mensagem técnica segura, sem incluir CPF, nome ou conteúdo do arquivo nos logs.
- A Lambda não confirma autenticidade do documento, não toma decisões e não inventa valores.

## Variáveis de ambiente

```text
DATA_BUCKET
DOCUMENTS_TABLE
KMS_KEY_ARN
BDA_PROJECT_ARN
BDA_PROFILE_ARN
RESULT_TTL_DAYS=7
MAX_FILE_SIZE_BYTES
```

`POC_ACCESS_KEY` permanece opcional: só é configurada se a tela ficar exposta à internet durante os testes.

## Observações da implementação

- A API segue o `custom_output_path` presente no `job_metadata.json` retornado pelo BDA; não interpreta esse metadado como resultado de extração.
- A `POC_ACCESS_KEY` não entra no bundle, logs ou DynamoDB. Ela fica no arquivo local ignorado e, por ser variável de ambiente da Lambda, também no state Terraform local. Isso é aceitável somente para esta PoC; produção deve usar um mecanismo de segredos.
