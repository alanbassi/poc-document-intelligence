# Spec 025 - Prevenção de falso positivo de CTPS em extrato CNIS/PIS

## Status

Implementada e publicada na AWS em 08/08/2026. O suporte próprio a PIS/CNIS está documentado na Spec 026.

## Objetivo

Evitar que um extrato CNIS/PIS seja classificado como `CTPS` apenas porque lista o número, a série e a UF de uma carteira de trabalho entre os dados cadastrais da pessoa.

## Escopo

- O fallback de CTPS pelo OCR padrão exige cabeçalho explícito: `CARTEIRA DE TRABALHO E PREVIDÊNCIA SOCIAL`, `CARTEIRA DE TRABALHO DIGITAL` ou `CTPS DIGITAL`.
- A ocorrência isolada de `CTPS` não é evidência suficiente para classificar o arquivo como carteira de trabalho.
- Quando o OCR identificar CNIS ou a combinação INSS com dados cadastrais, NIT ou PIS, a Lambda bloqueia a classificação de CTPS, inclusive se o Blueprint retornar CTPS indevidamente.
- A classificação de PIS/CNIS e seus campos próprios são definidos na Spec 026; esta regra continua responsável apenas por impedir o falso positivo de CTPS.

## Fluxo afetado

```text
OCR padrão → identificar CNIS/PIS? → sim: bloquear fallback CTPS → DESCONHECIDO
                                  └→ não: validar cabeçalho explícito de CTPS → CTPS quando aplicável
```

## Critérios de aceite

- Um extrato contendo `CNIS`, `INSS`, `NIT` ou `PIS` e uma referência a CTPS não retorna `documentType: "CTPS"` nem `workCard`.
- Uma CTPS física com o cabeçalho completo continua retornando `CTPS` com `format: "FISICA"`.
- Uma CTPS Digital continua retornando `CTPS` com `format: "DIGITAL"`.
- Testes automatizados cobrem o cenário CNIS/PIS e os testes existentes continuam aprovados.

## Segurança e LGPD

- A regra usa somente o texto transitório já processado para o documento; não cria armazenamento, log ou compartilhamento adicional de dados pessoais.
- O PDF real usado para diagnosticar o cenário não é incluído no repositório nem na massa de testes.
