# Configuração BDA

Os dois arquivos JSON desta pasta são schemas reais do Blueprint BDA:

- `identity-document-document-blueprint.schema.json`: PDF, tipo `DOCUMENT`.
- `identity-document-image-blueprint.schema.json`: PNG/JPG/JPEG, tipo `IMAGE`.

Eles têm os mesmos campos e instruções. A divisão existe porque o BDA exige um tipo de Blueprint específico para cada modalidade. O script [deploy-bda.ts](../backend/scripts/deploy-bda.ts) cria/atualiza os Blueprints e os associa ao projeto assíncrono da PoC.
