# PoC — leitura de documentos

Esta PoC tem um único objetivo: anexar um arquivo de RG, CIN, CPF, CNH, passaporte, certidão de casamento ou de união estável, título de eleitor, alistamento militar, comprovante de residência, CRM, Cartão do Cidadão ou CTPS em PDF, PNG ou JPG/JPEG e receber um JSON com os dados que o BDA conseguiu ler.

O contrato público canônico está na [Spec 001](specs/001-contrato-json-e-modelo-de-dominio.md). As extensões por tipo ficam nas Specs 016 a 022; o detalhe de endereço genérico está na [Spec 021](specs/021-comprovante-residencia-endereco-generico.md).

```text
Anexar arquivo → processar no BDA → mostrar JSON
```

Não valida autenticidade, não aprova documentos, não faz revisão manual e não toma decisões de negócio.

## Documentos essenciais

- [Charter da PoC](charter-poc-validacao-documental.md)
- [Roteiro de execução](roteiro-execucao-poc.md)
- [Orçamento](orcamento-infraestrutura-aws.md)
- [Blueprint BDA de documentos de identidade](blueprint-bda-documentos-identidade.md)
- [Roteiro de teste da extração](roteiro-teste-extracao.md)
- [Spec de testes E2E e massa sintética](specs/013-testes-e2e-e-massa-sintetica.md)
- [Spec de certidão de casamento](specs/016-certidao-de-casamento.md)
- [Spec de novos tipos documentais](specs/017-novos-tipos-documentais.md)
- [Spec do Cartão do Cidadão](specs/018-cartao-do-cidadao.md)
- [Spec da CTPS física e digital](specs/020-ctps-fisica-e-digital.md)
- [Spec de comprovante de residência](specs/021-comprovante-residencia-endereco-generico.md)
- [Spec de certidão de união estável](specs/022-certidao-uniao-estavel.md)
- [Spec de compressão adaptativa para BDA](specs/023-compressao-adaptativa-imagens-bda.md)
- [Spec de normalização de orientação para RG escaneado](specs/024-normalizacao-orientacao-rg-escaneado.md)
- [Fluxo simples](fluxo-poc-do-acesso-ao-resultado.drawio)
- [Ordem das specs](specs/README.md)

O diagrama [de componentes e comunicação](arquitetura-aws-componentes-e-comunicacao.drawio) é uma referência anterior e foi preservado sem alterações.

## Fonte de verdade

- **Contrato e comportamento por mudança:** specs em `docs/specs/`.
- **Decisões que orientam a solução:** ADRs em `docs/adr/`.
- **Configuração técnica do BDA:** schemas versionados em `infra/bda/`.
- **Código em execução:** `backend/src/types.ts` e `docs/openapi.yaml` para o contrato HTTP.

## Decisões de arquitetura

- [ADR 001 — Uso do Bedrock Data Automation](adr/001-uso-do-bedrock-data-automation.md)
- [ADR 002 — Node.js e TypeScript](adr/002-nodejs-typescript-na-api.md)
- [ADR 003 — Dados pessoais e BDA](adr/003-processamento-cross-region-e-lgpd.md)
- [ADR 004 — Terraform](adr/004-terraform-para-iac.md)
- [ADR 005 — Acesso simples de teste](adr/005-chave-compartilhada-para-acesso-poc.md)
- [ADR 006 — Polling simples](adr/006-polling-da-api-sem-step-functions-na-poc.md)
- [ADR 007 — Reconciliação entre BDA e OCR para endereço](adr/007-reconciliacao-bda-e-ocr-para-endereco.md)
