# PoC — leitura de documentos

Esta PoC tem um único objetivo: anexar um arquivo de RG, CIN, CPF, CNH ou passaporte em PDF, PNG ou JPG/JPEG e receber um JSON com os dados que o BDA conseguiu ler.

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
- [Fluxo simples](fluxo-poc-do-acesso-ao-resultado.drawio)
- [Ordem das specs](specs/README.md)

O diagrama [de componentes e comunicação](arquitetura-aws-componentes-e-comunicacao.drawio) é uma referência anterior e foi preservado sem alterações.
