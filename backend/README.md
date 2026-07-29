# API da PoC

Uma única Lambda em Node.js/TypeScript expõe três rotas:

| Método e rota | Função |
|---|---|
| `POST /v1/documents` | Cria o identificador e devolve uma URL pré-assinada para upload. |
| `POST /v1/documents/{documentId}/complete` | Confirma o envio, valida o arquivo e inicia o BDA. |
| `GET /v1/documents/{documentId}` | Consulta o BDA e devolve o status ou o JSON extraído. |

## Desenvolvimento

```powershell
npm install
npm run typecheck
npm test
npm run build
```

`npm run build` gera `dist/handler.mjs`, que o Terraform empacota para a Lambda.

## BDA

Com credenciais AWS configuradas para `us-east-1`, execute:

```powershell
npm run deploy:bda
```

O script cria ou atualiza um projeto BDA assíncrono e dois Blueprints equivalentes: um para PDF (`DOCUMENT`) e outro para PNG/JPG/JPEG (`IMAGE`). Ao final, imprime os ARNs a serem copiados para o `infra/terraform/terraform.tfvars` local.

O perfil BDA não é criado pelo script: informe o ARN habilitado para a conta no `terraform.tfvars`.
