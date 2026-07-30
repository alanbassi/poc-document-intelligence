# Spec 008 — Ajustes mínimos do resultado

- Validar CPF pelos dígitos verificadores; CPF inválido vira `null`.

- Remover máscara de CPF, RG, CNH e passaporte quando o valor for reconhecido.
- Converter datas reconhecidas para `YYYY-MM-DD`.
- Usar `null` quando não houver leitura confiável o suficiente para preencher o campo.

Não há score, regra de aceite nem validação de autenticidade nesta PoC.
