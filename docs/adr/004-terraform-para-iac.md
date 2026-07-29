# ADR 004 — Terraform

## Decisão

Usar um único stack Terraform, sem módulos internos nem workspaces, para S3, CloudFront, KMS, API Gateway, Lambda, DynamoDB e IAM. A separação por arquivos é apenas organizacional (`s3.tf`, `api.tf`, `lambda.tf` etc.), mantendo um único state fácil de entender.

O projeto e Blueprint BDA ficam em JSON versionado e são aplicados por script simples de deploy. Seus ARNs são passados ao Terraform como variáveis da Lambda.

O state é local e ignorado pelo Git durante a PoC individual. Antes de colaboração ou produção, a decisão de backend remoto protegido deve ser registrada em um novo ADR.
