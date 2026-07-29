# Terraform da PoC

Esta pasta conterá um único stack Terraform para a infraestrutura da PoC. A estrutura completa e as regras de simplificação estão na [Spec 004](../../docs/specs/004-infraestrutura-aws-e-iam.md).

Princípios:

- Um state e uma região (`us-east-1`).
- Um arquivo por componente AWS, sem módulos internos.
- State, arquivos `.tfvars` reais e artefatos de build não entram no Git.
- BDA Project e Blueprint são aplicados por script separado; Terraform recebe seus ARNs.
