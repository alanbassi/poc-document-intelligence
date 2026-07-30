# PoC Document Intelligence

![Node.js 22](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=0b1220)
![AWS](https://img.shields.io/badge/AWS-Bedrock%20Data%20Automation-FF9900?logo=amazonaws&logoColor=white)
![Terraform](https://img.shields.io/badge/IaC-Terraform-844FBA?logo=terraform&logoColor=white)

PoC técnica para anexar um documento de identidade brasileiro em **PDF, PNG ou JPG/JPEG** e receber um JSON com os dados extraídos pelo Amazon Bedrock Data Automation (BDA).

> A PoC lê informações; ela não confirma a autenticidade do documento, não aprova cadastros e não toma decisões de negócio.

## Teste a PoC

- **Front:** https://d1el63dnzbf007.cloudfront.net
- **API key de demonstração:** `z9QiseKZLou-9jalqVDKr0dr4kI_u-ii`

Use apenas documentos sintéticos ou formalmente autorizados. A chave é compartilhada, exclusiva para demonstração e pode ser rotacionada a qualquer momento. Não envie documentos pessoais reais.

## O que ela extrai

| Campo | Descrição |
|---|---|
| `documentType` | Tipo identificado: `RG`, `CIN`, `CPF`, `CNH`, `PASSPORT` ou `UNKNOWN`. |
| `fullName` | Nome completo. |
| `cpf`, `rg`, `cnh`, `passportNumber` | Números normalizados, sem máscara. |
| `birthDate` | Data no padrão `YYYY-MM-DD`. |
| `issuingAuthority`, `state` | Órgão emissor e UF quando visíveis. |

Campos ausentes ou ilegíveis retornam como `null`. O CPF passa pela validação dos dígitos verificadores.

## Arquitetura AWS

![Arquitetura AWS da PoC](docs/arquitetura-aws-componentes-e-comunicacao.png)

O diagrama-fonte está em [docs/arquitetura-aws-componentes-e-comunicacao.drawio](docs/arquitetura-aws-componentes-e-comunicacao.drawio).

| Componente | Responsabilidade |
|---|---|
| CloudFront + S3 | Hospeda a SPA React. |
| API Gateway HTTP API + Lambda | Recebe as ações da tela, gera a URL de upload e coordena o processamento. |
| S3 + KMS | Armazena temporariamente os arquivos e resultados criptografados. |
| Bedrock Data Automation | Lê o documento e produz a extração estruturada. |
| DynamoDB | Guarda o status do processamento e o JSON final por até sete dias. |

## Fluxo simplificado

```text
Usuário
  ↓ anexa PDF, PNG ou JPG
SPA React (CloudFront)
  ↓ cria o processamento
API Gateway → Lambda
  ↓ devolve URL pré-assinada
SPA → S3 criptografado com KMS
  ↓ confirma o upload
Lambda → Bedrock Data Automation
  ↓ processa de forma assíncrona
S3 (saída bruta) + DynamoDB (status e JSON)
  ↓ consulta de status a cada 2 segundos
SPA mostra o JSON extraído
```

## Limites da PoC

- Aceita PDF de até duas páginas, PNG e JPG/JPEG.
- O arquivo e a saída são removidos após sete dias.
- A API key é somente uma proteção mínima para demonstração; não é um mecanismo de autenticação de produção.
- Para documentos reais, é necessária autorização formal e avaliação de privacidade/LGPD antes do envio.

## Documentação

- [Charter da PoC](docs/charter-poc-validacao-documental.md)
- [Blueprint BDA](docs/blueprint-bda-documentos-identidade.md)
- [Roteiro de teste](docs/roteiro-teste-extracao.md)
- [Orçamento AWS](docs/orcamento-infraestrutura-aws.md)
- [Specs](docs/specs/README.md)
- [Contrato da API (OpenAPI/Swagger)](docs/openapi.yaml)

## Desenvolvimento local

```bash
# API
cd backend
npm ci
npm run build
npm test

# Front
cd ../frontend
npm ci
npm run dev
```

Para validar o fluxo visual, execute `npm run test:e2e` dentro de `frontend`. A massa de teste é sintética e marcada como não válida.

## Docker e Swagger

Com o Docker instalado, os comandos abaixo iniciam a SPA em `http://localhost:8080` e o Swagger UI em `http://localhost:8081`.

```powershell
$env:VITE_API_URL='https://m49dbbwnvb.execute-api.us-east-1.amazonaws.com'
docker compose up --build
```

Em macOS/Linux:

```bash
VITE_API_URL=https://m49dbbwnvb.execute-api.us-east-1.amazonaws.com docker compose up --build
```

No Swagger, clique em **Authorize**, informe a API key de demonstração no cabeçalho `x-poc-access-key` e use apenas arquivos sintéticos ou formalmente autorizados.

O serviço `lambda` é opcional e não inicia por padrão. Ele empacota a função no runtime AWS Lambda para diagnóstico; como depende dos recursos AWS existentes, requer as variáveis de ambiente da infraestrutura.

```bash
docker compose --profile lambda up --build lambda
```

Os containers são apenas uma alternativa local. A publicação da PoC na AWS continua sendo feita pelo Terraform em `infra/terraform/`.
