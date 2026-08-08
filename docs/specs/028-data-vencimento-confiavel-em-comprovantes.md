# Spec 028 - Data de vencimento confiável em comprovantes

## Status

Implementada e publicada na AWS em 08/08/2026.

## Objetivo

Evitar que `residence.dueDate` exponha uma data incorreta, especialmente quando uma fatura contém anotações manuscritas de pagamento, emissão ou outras datas financeiras.

## Escopo

- `referenceMonth` é o campo temporal prioritário para indicar a competência e atualidade do comprovante de residência.
- O mês pode vir como `MM/AAAA` ou escrito por extenso em um cabeçalho de competência, como `Essa conta é de: NOVEMBRO 2025`; a saída é sempre normalizada para `MM/AAAA`.
- `dueDate` permanece opcional.
- A Lambda só devolve `dueDate` quando o OCR padrão encontrar uma data associada explicitamente ao rótulo `Vencimento`.
- Datas ao lado de `Pago`, `Pagamento`, emissão ou anotações manuscritas não preenchem `dueDate`.
- Se não houver evidência explícita de vencimento, `dueDate` retorna `null`; o front não exibe campos nulos.
- A regra não altera endereço, emissor, titular, mês de referência, custo ou número de chamadas ao BDA.

## Fluxo afetado

```text
OCR da fatura → localizar rótulo Vencimento + data → preencher dueDate
              └→ sem rótulo confiável → dueDate: null
```

## Critérios de aceite

- Uma fatura com `Pago 03/12/2025` e `Vencimento 01/12/2025` retorna somente `dueDate: "2025-12-01"`.
- Uma data estruturada pelo BDA sem evidência de rótulo no OCR não é devolvida como vencimento.
- `referenceMonth` continua sendo retornado quando visível, independentemente de `dueDate`.
- O texto `Essa conta é de: NOVEMBRO 2025` retorna `referenceMonth: "11/2025"`.
- Testes automatizados cobrem conflito entre data de pagamento e vencimento.

## Segurança e LGPD

- A mudança reduz a exposição de informação financeira imprecisa; não adiciona dados, armazenamento, logs ou serviços.
- Valores monetários, linhas digitáveis e dados de pagamento continuam fora do JSON.
