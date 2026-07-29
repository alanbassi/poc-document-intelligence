# Spec 013 — Testes E2E e massa sintética

## Objetivo

Validar automaticamente a experiência da PoC sem usar documentos pessoais e, em uma etapa controlada, validar o fluxo real com AWS/BDA.

## Massa sintética

A massa será gerada por código a partir de dados fictícios e determinísticos. Nenhum documento real, CPF real, nome de pessoa real ou layout oficial é usado.

- Todo arquivo contém a marca visível `DOCUMENTO FICTÍCIO — NÃO VÁLIDO`.
- Os identificadores são deliberadamente fictícios ou inválidos; não representam pessoas nem documentos existentes.
- Os campos esperados ficam no arquivo `test-data/generated/fixture-manifest.json`.
- O gerador produz PDF, PNG e JPG/JPEG, além de variações inclinadas, comprimidas, desconhecidas e um PDF com três páginas para testar rejeição.
- A massa é gerada localmente pelo comando `npm run generate:test-data` no diretório `backend`; os binários não entram no Git.

## Camadas de teste

### 1. E2E de interface com Playwright

Os testes Playwright iniciam a SPA com uma API simulada no navegador. Eles não chamam AWS, S3 ou BDA e não geram custo.

Cobertura mínima:

- bloqueio de anexo sem a declaração de uso autorizado;
- anexo de arquivo sintético;
- envio para URL pré-assinada simulada;
- polling de `PROCESSING` até `COMPLETED`;
- apresentação e cópia do JSON;
- persistência da API key somente após sucesso;
- erro técnico e possibilidade de nova tentativa.

### 2. Smoke E2E com AWS/BDA

Um script HTTP separado envia um conjunto pequeno de arquivos sintéticos pela API já hospedada, consulta o resultado e compara os campos definidos no manifesto. O PDF de três páginas também é enviado para confirmar a rejeição antes de qualquer chamada ao BDA. Ele só executa quando `POC_E2E_AWS=true`, para evitar custo acidental.

Variáveis necessárias:

```text
POC_E2E_AWS=true
POC_E2E_API_URL=https://...execute-api...
POC_E2E_ACCESS_KEY=opcional
```

Esse teste é manual ou noturno; não deve rodar em cada pull request. A saída mede a qualidade real do Blueprint/BDA, enquanto o Playwright valida somente a experiência da tela.

## Evolução da massa

Depois da validação técnica, uma massa privada de documentos reais poderá ser usada somente com autorização formal, em armazenamento restrito e fora do Git. Ela não substitui a massa sintética e não faz parte desta implementação inicial.
