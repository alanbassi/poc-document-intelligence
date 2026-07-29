# Terraform da PoC

Um único stack, na região `us-east-1`, cria somente S3, KMS, CloudFront, API Gateway HTTP API, Lambda, DynamoDB e permissões IAM mínimas.

## Pré-requisitos

- Terraform 1.8 ou superior;
- credenciais AWS configuradas para a conta da PoC;
- Node.js 22 ou superior;
- BDA Project e Blueprints aplicados pelo script em `backend`.

## Deploy

```powershell
# 1. Gerar os artefatos que serão publicados
Set-Location ..\..\backend
npm install
npm run build
npm run deploy:bda

# 2. Copiar os ARNs impressos pelo script para o arquivo local
Set-Location ..\infra\terraform
Copy-Item terraform.tfvars.example terraform.tfvars

# 3. Preencher name_suffix, os ARNs BDA e uma chave da PoC
terraform init
terraform fmt -recursive
terraform validate
terraform plan
terraform apply
```

Depois do `apply`, copie o valor de `api_url` para `frontend/.env.local` como `VITE_API_URL=...`, execute `npm run build` no diretório `frontend` e rode novamente `terraform apply` para publicar a SPA no prefixo privado `web/`.

## Observações

- `terraform.tfvars`, state e artefatos de build não entram no Git.
- A chave compartilhada da PoC fica como variável sensível do Terraform e variável de ambiente da Lambda; ela não é criada nem exibida no front.
- A exclusão do bucket não é forçada pelo Terraform. Remova os arquivos temporários de forma consciente antes de executar `terraform destroy`.
