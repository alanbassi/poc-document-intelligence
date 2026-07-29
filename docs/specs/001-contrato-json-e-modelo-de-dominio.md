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

- `documentType`: `RG`, `CIN`, `CPF`, `CNH`, `PASSPORT` ou `UNKNOWN`.
- Valores ausentes, ilegíveis ou não aplicáveis são `null`.
- CPF, RG, CNH e passaporte são devolvidos sem máscara; datas usam `YYYY-MM-DD` quando reconhecidas.
- O JSON não contém score, evidência, status de autenticidade, decisão ou aprovação.
