# Spec 014 — Conteinerização e contrato OpenAPI

## Objetivo

Permitir executar localmente a interface da PoC e consultar/testar o contrato da API, sem alterar os recursos AWS nem incluir credenciais nos arquivos versionados.

## Escopo

- Criar um Dockerfile para o frontend React, servindo o build estático em Nginx.
- Criar um Dockerfile para empacotar a Lambda Node.js em imagem compatível com o runtime AWS Lambda.
- Criar um `docker-compose.yml` com frontend, Swagger UI e um perfil opcional para a Lambda.
- Documentar os três endpoints existentes em um arquivo OpenAPI 3.1.
- Atualizar o README com os comandos de uso local e o link para o contrato.

## Fora de escopo

- Criar containers, clusters, ECR, ECS, EC2 ou qualquer novo recurso AWS.
- Substituir a Lambda, o API Gateway ou o deploy Terraform atual por containers.
- Armazenar chaves AWS, API key ou documentos em imagens Docker, Compose ou Git.
- Simular localmente S3, DynamoDB ou Bedrock Data Automation.

## Arquitetura local

```text
Navegador
  ├─ http://localhost:8080  → SPA React em container
  └─ http://localhost:8081  → Swagger UI em container
                                  ↓
                         API AWS já publicada

Perfil opcional `lambda`
  http://localhost:9000 → runtime Lambda (invocação pelo endpoint Lambda Runtime API)
```

O perfil `lambda` é apenas para empacotamento/diagnóstico da função. Como a função depende de S3, DynamoDB, KMS e BDA, ele exige configurações AWS explícitas e não é iniciado pelo comando padrão.

## Contrato da API

- A segurança é a API key enviada no cabeçalho `x-poc-access-key`.
- `POST /v1/documents` cria um processamento e devolve URL pré-assinada de upload.
- `POST /v1/documents/{documentId}/complete` valida o arquivo enviado e inicia o BDA.
- `GET /v1/documents/{documentId}` devolve o status e, ao concluir, o JSON extraído.
- São aceitos PDF (até cinco páginas), PNG e JPEG; os campos ilegíveis retornam `null`.

## Critérios de aceite

- O contrato `docs/openapi.yaml` descreve todos os endpoints e respostas públicas atuais.
- O Compose não contém credenciais ou valores secretos.
- Os contextos Docker ignoram arquivos `.env`, builds locais, dependências e relatórios de teste.
- `docker compose up --build` disponibiliza frontend em `8080` e Swagger UI em `8081`, quando Docker estiver instalado.
- As imagens são construídas em múltiplos estágios e não levam dependências de desenvolvimento ao runtime.
- A documentação explica que a publicação AWS continua sendo feita pelo Terraform existente.

## Segurança e LGPD

- Nenhuma credencial ou documento entra na imagem.
- A API key de demonstração é digitada no Swagger/UI pelo usuário; não é gravada no Compose.
- O Swagger aponta para a API de demonstração existente. Use somente documentos sintéticos ou formalmente autorizados.

## Implementação e validação

- Criados `backend/Dockerfile`, `frontend/Dockerfile`, seus respectivos `.dockerignore` e `docker-compose.yml`.
- Criado `docs/openapi.yaml`, validado com Redocly CLI.
- Backend validado com typecheck, testes unitários e build; frontend validado com build e três testes E2E.
- A máquina de desenvolvimento não possui Docker instalado; por isso, o build/execução dos containers deve ser validado após instalar o Docker Desktop.
- O Terraform foi aplicado somente para publicar a versão atual da SPA. A verificação posterior não encontrou mudanças pendentes na infraestrutura.
