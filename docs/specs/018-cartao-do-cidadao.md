# Spec 018 - Cartão do Cidadão

## Status

Implementada e publicada. O tipo foi incluído no contrato, mapeador, Blueprints e massa sintética.

## Objetivo

Reconhecer Cartão do Cidadão emitido pela Caixa em PDF, PNG ou JPG/JPEG e devolver os dados visíveis do cartão sem classificá-lo como CIN, RG ou outro documento de identidade.

## Escopo

- Adicionar `CARTAO_DO_CIDADAO` ao `documentType` público.
- Extrair o nome impresso, o número principal do cartão, o número da via, a data de emissão e o emissor quando visíveis.
- Tratar o número principal como `cardNumber`; a PoC não afirma que ele é CPF, PIS, PASEP, NIS ou outro identificador sem rótulo explícito no próprio arquivo.
- Não usar o código de sequência, versão ou via do cartão como RG, CNH, CPF ou número principal.

## Contrato alvo

```json
{
  "documentType": "CARTAO_DO_CIDADAO",
  "fullName": "texto visível ou null",
  "cpf": null,
  "rg": null,
  "cnh": null,
  "passportNumber": null,
  "birthDate": null,
  "issuingAuthority": null,
  "state": null,
  "citizenCard": {
    "cardNumber": "somente dígitos ou null",
    "cardIssueNumber": "somente dígitos ou null",
    "issueDate": "YYYY-MM-DD ou null",
    "issuer": "texto visível ou null"
  }
}
```

- `citizenCard` é `null` para todos os outros tipos de documento.
- Para `CARTAO_DO_CIDADAO`, o emissor aparece somente em `citizenCard.issuer`; `issuingAuthority` permanece `null` para não duplicar o valor.
- `cardIssueNumber` registra o sufixo de via visualmente separado ao lado do número principal; ele não é concatenado a `cardNumber`.
- A data é preenchida apenas quando associada explicitamente a emissão do cartão.
- Campos ausentes, ilegíveis ou ambíguos retornam `null`; a PoC não infere identidade, benefício, vínculo trabalhista ou validade do cartão.

## Fluxo e implementação

1. Os Blueprints `DOCUMENT` e `IMAGE` identificam as expressões “Cartão do Cidadão” e “CAIXA” como `CARTAO_DO_CIDADAO`.
2. O mapeador converte o número principal e o número da via em dígitos, a emissão em `YYYY-MM-DD` e impede que valores auxiliares sejam mapeados para `rg`.
3. Tipos TypeScript, OpenAPI, frontend e massa sintética incluem o novo objeto `citizenCard`.
4. A tela continua exibindo e copiando somente valores não nulos; a resposta técnica da API mantém o contrato completo.

Os dois Blueprints passaram de 30 para 34 campos. O BDA cobra US$ 0,0005 adicional por campo acima de 30, por página ou imagem processada: esta ampliação acrescenta US$ 0,002 por unidade processada.

## Critérios de aceite

- Um Cartão do Cidadão sintético é classificado como `CARTAO_DO_CIDADAO`, nunca como `CIN` ou `RG`.
- O número principal legível é devolvido em `citizenCard.cardNumber`, sem máscara.
- A via legível, quando separada do número principal, é devolvida em `citizenCard.cardIssueNumber`, sem máscara e sem concatenação.
- A data após o rótulo de emissão é devolvida em `citizenCard.issueDate` no padrão `YYYY-MM-DD`.
- Código auxiliar do cartão não preenche `rg`.
- Os tipos existentes não sofrem regressão nos testes unitários, E2E e smoke explícito da AWS.

## Segurança e LGPD

- O Cartão do Cidadão pode conter nome e identificador associado a serviços sociais ou trabalhistas. O seu tratamento exige finalidade, autorização e retenção curta compatíveis com esses dados.
- O arquivo segue criptografia KMS e retenção de 7 dias no S3 e no registro do DynamoDB; conteúdo e valores extraídos não podem ser colocados em logs.
- A massa versionada deve ser totalmente sintética. Cartões reais servem apenas para refinamento autorizado, sem inclusão em Git, documentação, prints ou testes automatizados.
