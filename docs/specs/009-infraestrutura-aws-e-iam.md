# Spec 009 — Infraestrutura mínima

Terraform cria somente:

- um bucket S3 com prefixes para `web/`, `uploads/` e `bda-output/`;
- uma distribuição CloudFront com Origin Access Control para entregar somente o prefixo `web/` do S3;
- API Gateway HTTP API;
- uma Lambda Node.js/TypeScript;
- uma chave KMS gerenciada pela empresa para o bucket de dados;
- uma tabela DynamoDB Standard em modo on-demand, com TTL de 7 dias;
- papéis IAM mínimos para Lambda e BDA acessarem S3 e KMS;
- lifecycle de 7 dias para arquivos temporários.

Não criar Step Functions, SQS, SNS, EventBridge, WAF ou NAT Gateway.
