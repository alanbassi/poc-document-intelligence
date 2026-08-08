# Spec 022 - Certidão de união estável

## Validação concluída

Em 08/08/2026, uma certidão escaneada de duas páginas foi processada com sucesso no ambiente AWS. O retorno foi classificado como `CERTIDAO_DE_UNIAO_ESTAVEL`, com o objeto `marriage` e os nomes das duas partes. Não se registram valores pessoais nesta spec.

Novo tipo `CERTIDAO_DE_UNIAO_ESTAVEL`. Reutiliza o objeto `marriage` para os nomes das duas pessoas, data da união/registro e dados cartoriais visíveis. Campos de identidade raiz permanecem nulos. A PoC não valida autenticidade ou situação civil; dados ausentes retornam nulos e não entram em logs.
