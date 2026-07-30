# Spec 004 — Infraestrutura mínima

## Organização do Terraform

A PoC usa **um único stack Terraform**. Não haverá módulos internos, workspaces, cópias por ambiente ou abstrações genéricas antes de existir uma necessidade real.

```text
infra/
  bda/
    identity-document-document-blueprint.schema.json  # schema para PDF
    identity-document-image-blueprint.schema.json     # schema para PNG/JPG/JPEG
    README.md                                         # explicação dos Blueprints
  scripts/
    provision_bda_resources.py  # cria/atualiza os recursos BDA a partir de infra/bda
  terraform/
    versions.tf       # versões do Terraform e provider AWS
    providers.tf      # região us-east-1 e tags padrão
    variables.tf      # entradas da PoC
    main.tf           # nome do projeto e valores comuns
    s3.tf             # bucket, prefixes, lifecycle e criptografia KMS
    cloudfront.tf     # distribuição e acesso privado ao S3 web
    api.tf            # HTTP API, rotas e permissões da Lambda
    lambda.tf         # função, build e variáveis de ambiente
    dynamodb.tf       # tabela on-demand e TTL
    iam.tf            # permissões mínimas de Lambda, S3, KMS e BDA
    outputs.tf        # URL da SPA, URL da API e nomes/ARNs úteis
    terraform.tfvars.example
    README.md         # comandos de init, plan, apply e destroy
```

- Cada arquivo pode referenciar recursos dos demais; a separação é só para leitura, pois tudo é um único state.
- O state inicial fica local e nunca entra no Git. Antes de trabalho compartilhado ou produção, será migrado para backend remoto protegido.
- `terraform.tfvars` também não entra no Git. Nesta PoC ele pode conter a chave compartilhada simples da API; como consequência, ela fica no state local e não é uma solução de produção.
- A Lambda recebe ARNs, nomes de recursos, limites e, opcionalmente, a chave compartilhada da PoC como variáveis de ambiente.
- Não usar `count`/`for_each` genéricos, módulos reutilizáveis, múltiplos providers ou recursos condicionais nesta etapa.

Terraform cria somente:

- um bucket S3 com prefixes para `web/`, `uploads/` e `bda-output/`;
- uma distribuição CloudFront com Origin Access Control para entregar somente o prefixo `web/` do S3;
- API Gateway HTTP API;
- uma Lambda Node.js/TypeScript;
- uma chave KMS gerenciada pela empresa para o bucket de dados;
- uma tabela DynamoDB Standard em modo on-demand, com TTL de 7 dias;
- permissões IAM mínimas na Lambda para S3, KMS, DynamoDB e BDA;
- lifecycle de 7 dias para arquivos temporários.

Não criar Step Functions, SQS, SNS, EventBridge, WAF ou NAT Gateway.

## BDA fora do state

O projeto e os Blueprints BDA serão mantidos como JSON versionado e aplicados por um script de deploy idempotente. Isso evita adicionar outro provider Terraform e evita que ajustes experimentais de extração alterem o state da infraestrutura. Há dois Blueprints físicos com o mesmo contrato: um `DOCUMENT` para PDF e um `IMAGE` para PNG/JPG/JPEG, pois o BDA separa essas modalidades.

O script consulta o projeto BDA já criado e informa seu ARN ao Terraform como variável para a Lambda. A ordem de deploy é:

```text
1. Aplicar projeto/Blueprints BDA pelo script
2. Gerar o `terraform.tfvars` local com o ARN do projeto
3. terraform init → plan → apply
```

## Permissão KMS para BDA

A Lambda recebe apenas `kms:GenerateDataKey`, `kms:Decrypt`, `kms:DescribeKey` e `kms:CreateGrant` para a chave da PoC quando a chamada passa pelo Bedrock da mesma conta e região. O `CreateGrant` é necessário para o BDA processar arquivos criptografados com chave gerenciada pelo cliente.
