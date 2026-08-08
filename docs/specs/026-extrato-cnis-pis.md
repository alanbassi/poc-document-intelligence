# Spec 026 - Extrato CNIS associado ao PIS

## Status

Implementada e publicada na AWS em 08/08/2026.

## Objetivo

Reconhecer o extrato de Dados Cadastrais do CNIS quando ele identificar o administrador do NIT como PIS ou PASEP, sem confundi-lo com os documentos listados dentro do extrato.

## Escopo

- Retornar `documentType: "PIS"` quando o OCR contiver CNIS ou o administrador do NIT indicar PIS/PASEP.
- Retornar dados comuns da pessoa quando visíveis e válidos: `fullName`, `cpf` e `birthDate`.
- Retornar em `pis` somente os campos próprios explicitamente identificados:
  - `nit`: número NIT/PIS sem máscara;
  - `administrator`: `PIS` ou `PASEP`;
  - `registrationDate`: data de cadastramento em ISO (`AAAA-MM-DD`).
- Não promover RG, CTPS, CNH, título eleitoral ou órgão emissor listados no cadastro para campos do documento atual.
- Para PDF com texto nativo, complementar um campo PIS ausente no OCR padrão com o texto nativo do mesmo arquivo. O OCR padrão continua sendo a fonte prioritária quando ambos fornecerem o campo.
- Não extrair endereço, telefone, e-mail, filiação ou vínculos previdenciários nesta PoC.

## Fluxo afetado

```text
OCR padrão → CNIS + PIS/PASEP? → classificar PIS → extrair NIT e data rotulados → JSON
                         └→ não → seguir classificação existente
```

## Contrato de saída

```json
{
  "documentType": "PIS",
  "fullName": "NOME QUANDO VISIVEL",
  "cpf": "SOMENTE_SE_VALIDO",
  "birthDate": "AAAA-MM-DD",
  "pis": {
    "nit": "NUMERO_SEM_MASCARA",
    "administrator": "PIS",
    "registrationDate": "AAAA-MM-DD"
  }
}
```

## Critérios de aceite

- Um extrato CNIS que contenha CTPS, RG ou título de eleitor em sua seção de documentos retorna `PIS`, não `CTPS` ou RG.
- O NIT somente é devolvido quando tiver 11 dígitos após normalização.
- A data de cadastramento é devolvida em ISO apenas quando houver rótulo e data válidos.
- Um NIT ausente no OCR padrão e disponível no texto nativo do mesmo PDF é devolvido no objeto `pis`.
- Campos de documentos internos, como série da CTPS ou órgão emissor do RG, não aparecem no resultado do extrato PIS.
- O contrato OpenAPI e testes automatizados incluem o novo tipo.

## Segurança e LGPD

- NIT e CPF são dados pessoais e só existem no resultado do processamento conforme a retenção temporária já definida para a PoC.
- A massa automatizada usa somente valores fictícios; nenhum documento real é versionado ou registrado em logs.
