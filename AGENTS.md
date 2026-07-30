# Regras do projeto

## Objetivo da PoC

Esta PoC recebe um documento de identidade brasileiro em PDF, PNG ou JPG/JPEG e devolve um JSON com os dados extraídos. Ela não valida a autenticidade do documento nem toma decisões de negócio.

## Fluxo de specs

- As especificações vivem em `docs/specs/` e seguem o padrão `NNN-nome-da-spec.md`.
- Antes de implementar uma mudança funcional, crie ou atualize a spec correspondente.
- A spec deve registrar objetivo, escopo, contrato/fluxo afetado, critérios de aceite e impactos de segurança ou LGPD quando aplicável.
- Atualize a spec ao concluir a implementação; não deixe decisões relevantes somente no código ou no chat.
- Não altere o diagrama `docs/arquitetura-aws-componentes-e-comunicacao.drawio` sem autorização explícita do usuário.

## Convenções técnicas

- O backend é Node.js/TypeScript executado como AWS Lambda; mantenha os endpoints e o contrato OpenAPI alinhados.
- O frontend é React/Vite e deve permanecer simples, focado em anexar o arquivo e mostrar o JSON.
- A infraestrutura é Terraform em `infra/terraform/`; não criar recursos AWS fora das specs e do plano aprovado.
- Usar documentos e dados sintéticos nos testes. Nunca versionar documentos pessoais, credenciais AWS, estados Terraform, arquivos `.tfvars` locais ou chaves de acesso.

## Validação mínima

- Backend: `npm run typecheck`, `npm test` e `npm run build` em `backend/`.
- Frontend: `npm run build` e, quando a interface mudar, `npm run test:e2e` em `frontend/`.
- Infraestrutura: revisar `terraform plan` antes de `terraform apply`.

## Comunicação

- Responder e documentar em português quando a solicitação estiver em português.
- Explicar mudanças de arquitetura, custo, segurança e LGPD de forma objetiva.
