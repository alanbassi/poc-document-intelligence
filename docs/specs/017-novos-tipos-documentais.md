# Spec 017 - Novos tipos documentais

## Status

Implementada e publicada na AWS. Tipos, mapeador, OpenAPI, massa sintética e schemas versionados foram atualizados; os quatro tipos estão disponíveis após a aplicação dos Blueprints e da Lambda.

## Objetivo

Adicionar ao processamento da PoC os documentos solicitados pelo cliente, preservando os tipos já existentes: RG, CPF, CIN, CNH, passaporte e certidão de casamento.

## Ajuste - data de emissão do título de eleitor

O objeto `voter` passa a conter `issueDate`, no formato `YYYY-MM-DD` ou `null`. O Blueprint extrai apenas uma data visivelmente associada a `DATA DE EMISSAO`, `EMISSAO` ou rótulo equivalente; data de nascimento, eleição ou data sem finalidade clara não é usada.

Implementado e publicado na AWS em 08/08/2026, com atualização dos Blueprints `DOCUMENT` e `IMAGE`, contrato OpenAPI, Lambda e tipos do frontend.

## Novos tipos do contrato

Os valores públicos não usam acentos para permanecerem estáveis em JSON:

| Documento | `documentType` |
|---|---|
| Título de eleitor | `TITULO_DE_ELEITOR` |
| Documento de alistamento militar | `ALISTAMENTO_MILITAR` |
| Comprovante de residência | `COMPROVANTE_DE_RESIDENCIA` |
| Carteira ou documento de CRM | `CRM` |

## Contrato alvo

Os campos comuns existentes continuam disponíveis. Campos que pertencem apenas a um tipo ficam em objetos específicos, evitando sobrecarregar `rg`, `cnh` ou `fullName`.

```json
{
  "documentType": "TITULO_DE_ELEITOR | ALISTAMENTO_MILITAR | COMPROVANTE_DE_RESIDENCIA | CRM",
  "fullName": "texto visível ou null",
  "cpf": "texto visível ou null",
  "rg": null,
  "cnh": null,
  "passportNumber": null,
  "birthDate": "YYYY-MM-DD ou null",
  "issuingAuthority": "texto visível ou null",
  "state": "UF ou null",
  "voter": {
    "registrationNumber": "texto visível ou null",
    "zone": "texto visível ou null",
    "section": "texto visível ou null",
    "municipality": "texto visível ou null"
  },
  "military": {
    "registrationNumber": "texto visível ou null"
  },
  "residence": {
    "street": "texto visível ou null",
    "number": "texto visível ou null",
    "complement": "texto visível ou null",
    "neighborhood": "texto visível ou null",
    "city": "texto visível ou null",
    "state": "UF ou null",
    "postalCode": "somente dígitos ou null"
  },
  "crm": {
    "registrationNumber": "texto visível ou null",
    "state": "UF ou null"
  }
}
```

- Apenas o objeto aplicável ao tipo identificado é preenchido; os demais são `null`.
- `fullName`, CPF e data só são extraídos se estiverem visíveis. O mapeador remove um rótulo de campo isolado no fim do nome (`NOME`, `TITULAR` ou `PORTADOR`) quando o BDA o acrescentar indevidamente. A presença isolada de CPF não muda a classificação nem valida o documento.
- Endereço é extraído como aparece no arquivo; a PoC não consulta CEP, não padroniza endereço por fonte externa e não comprova residência.
- Para CRM, `registrationNumber` contém somente os dígitos do número visualmente impresso; a UF fica em `crm.state`. A PoC não consulta conselho profissional, não confirma regularidade e não valida se o titular está habilitado.
- Para título de eleitor e alistamento militar, os números são devolvidos sem máscara somente quando claramente visíveis. No título, `municipality` representa o município de domicílio eleitoral quando impresso; não é inferido pela zona ou pela UF.

## Implementação concluída localmente

1. `DocumentType`, OpenAPI, tipos do frontend e mapeador da Lambda incluem os quatro valores e `voter.municipality`.
2. O contrato público possui os objetos opcionais `voter`, `military`, `residence` e `crm`, nulos quando não se aplicam.
3. Os dois schemas em `infra/bda/` foram atualizados e os Blueprints `DOCUMENT` e `IMAGE` foram reaplicados ao projeto BDA.
4. As instruções do Blueprint diferenciam comprovante de residência de documento de identidade e não inferem dados ausentes.
5. A massa sintética inclui cada novo tipo em imagem e a certidão da Spec 016 em PDF textual e escaneado.
6. Testes unitários e E2E foram atualizados. O smoke da AWS permanece explícito e será executado depois da aplicação dos Blueprints.

## Ampliação: faturas de serviços como comprovante

- Faturas de telecomunicação, energia, água, gás ou internet podem ser classificadas como `COMPROVANTE_DE_RESIDENCIA` quando houver emissor identificável, indicação de fatura/conta e endereço do titular visível.
- O objeto `residence` passa a incluir `issuer`, `issueDate`, `dueDate` e `referenceMonth` quando explicitamente impressos.
- Valor cobrado, número de conta, código de cliente, linha digitável e QR Code ficam fora do contrato por minimização de dados.
- Para layouts em que o Blueprint não preencher esses campos, a Lambda usa apenas rótulos explícitos do OCR padrão (`FATURA`, emissor e endereço/CEP); não deduz residência por CPF ou por uma fatura sem endereço.

## Critérios de aceite

- Cada documento sintético é classificado com o `documentType` correto.
- Campos específicos são preenchidos somente quando visíveis; os demais retornam `null`.
- Comprovante de residência devolve endereço extraído, mas não valida que a pessoa resida no local.
- CRM devolve somente o número e a UF visíveis, sem validar registro profissional.
- Os tipos atuais, incluindo passaporte e a futura certidão de casamento, não sofrem regressão.
- PDFs escaneados continuam usando o pré-processamento da Spec 015 antes do Blueprint `IMAGE`.
- O município do título só é devolvido quando estiver visível; zona e UF não são usadas para deduzi-lo.

## Segurança e LGPD

- Comprovantes de residência podem conter endereço, contas, valores e dados de mais de uma pessoa. A extração deve seguir finalidade definida e minimização: somente os campos previstos no contrato podem ser devolvidos.
- Todos os documentos continuam criptografados com KMS, sujeitos à retenção curta e sem conteúdo ou valores extraídos nos logs.
- Testes usam somente massa sintética. Documento real depende de autorização formal externa que cubra o tipo de dado e os titulares presentes no arquivo.
