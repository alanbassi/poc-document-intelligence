# Spec 001 — JSON extraído

## Objetivo

Devolver um JSON simples com os valores que o BDA encontrou no arquivo enviado.

```json
{
  "documentType": "RG",
  "fullName": "JOÃO DA SILVA",
  "cpf": "12345678909",
  "rg": "123456789",
  "cnh": null,
  "passportNumber": null,
  "birthDate": "1990-05-20",
  "issuingAuthority": "SSP",
  "state": "SP"
}
```

## Regras

- `documentType`: `RG`, `CIN`, `CPF`, `CNH`, `PASSAPORTE`, `CERTIDAO_DE_CASAMENTO`, `CERTIDAO_DE_UNIAO_ESTAVEL`, `TITULO_DE_ELEITOR`, `ALISTAMENTO_MILITAR`, `COMPROVANTE_DE_RESIDENCIA`, `CRM`, `CARTAO_DO_CIDADAO`, `CTPS` ou `DESCONHECIDO`.
- Valores ausentes, ilegíveis ou não aplicáveis são `null`.
- CPF, RG, CNH e passaporte são devolvidos sem máscara; datas usam `YYYY-MM-DD` quando reconhecidas.
- O JSON não contém score, evidência, status de autenticidade, decisão ou aprovação.

## Extensões publicadas

A [Spec 016](016-certidao-de-casamento.md) e a [Spec 022](022-certidao-uniao-estavel.md) ampliam o contrato com `documentType: CERTIDAO_DE_CASAMENTO` ou `CERTIDAO_DE_UNIAO_ESTAVEL` e o objeto `marriage`. Ele contém os dois nomes, a data do ato e dados de registro quando visíveis; para esses tipos, `fullName` é `null`, pois não há um único titular inequívoco.

A [Spec 017](017-novos-tipos-documentais.md) adiciona os tipos `TITULO_DE_ELEITOR`, `ALISTAMENTO_MILITAR`, `COMPROVANTE_DE_RESIDENCIA` e `CRM`, além dos objetos específicos `voter`, `military`, `residence` e `crm`. Todos esses valores já fazem parte do contrato publicado.

A [Spec 018](018-cartao-do-cidadao.md) adiciona `CARTAO_DO_CIDADAO` e o objeto `citizenCard`, com número principal, data de emissão e emissor quando visíveis. O número não é classificado como CPF, PIS, PASEP ou NIS sem rótulo explícito no documento.

A [Spec 020](020-ctps-fisica-e-digital.md) adiciona `CTPS` e o objeto `workCard` para dados de identificação da carteira física ou digital. Vínculos trabalhistas não fazem parte do contrato desta PoC.
