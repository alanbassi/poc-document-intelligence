# Spec 003 — Extração com BDA

## Objetivo

Usar um único projeto BDA com um Blueprint enxuto de documentos de identidade para extrair tipo, nome, CPF, RG, CNH, passaporte, data de nascimento, órgão emissor e UF de PDF, PNG ou JPG/JPEG.

## Regras

- O BDA recebe o arquivo no S3 e produz a saída no S3.
- A API inicia o processamento assíncrono e lê a saída ao final.
- A API apenas adapta a saída do Blueprint ao JSON público; não executa OCR próprio nem completa dados ausentes.

## Configuração do Blueprint

Os schemas versionados dos Blueprints ficam em `infra/bda/`, junto dos demais artefatos operacionais de infraestrutura. O script `infra/scripts/provision_bda_resources.py` os lê diretamente dessa pasta; mover os arquivos não altera o projeto ou os Blueprints já criados na AWS.

O Blueprint não é somente o JSON de resposta. Ele é a configuração que orienta o BDA sobre **o que extrair**, **como interpretar cada valor** e **como estruturar a saída**.

Será criado um único projeto BDA da PoC e uma única configuração lógica de campos. Como o BDA diferencia a modalidade `DOCUMENT` da modalidade `IMAGE`, essa configuração é aplicada em dois Blueprints físicos equivalentes: `poc-identity-document` para PDF e `poc-identity-image` para PNG/JPG/JPEG. Os dois ficam associados ao projeto; ao receber o arquivo, o BDA escolhe o Blueprint compatível com sua modalidade.

### Campos configurados

| Campo | Tipo | Regra de extração |
|---|---|---|
| `documentType` | enum | `RG`, `CIN`, `CPF`, `CNH`, `PASSPORT` ou `UNKNOWN`. Identifica apenas o tipo aparente; não certifica validade. |
| `fullName` | texto | Nome completo visível no documento. |
| `cpf` | texto | CPF visível no documento. |
| `rg` | texto | Número de RG visível no documento. |
| `cnh` | texto | Número de registro da CNH visível no documento. |
| `passportNumber` | texto | Número do passaporte visível no documento. |
| `birthDate` | data/texto | Data de nascimento visível. |
| `issuingAuthority` | texto | Órgão emissor visível, por exemplo `SSP` ou `DETRAN`. |
| `state` | texto | UF associada ao órgão emissor, quando visível. |

### Instruções do Blueprint

- Extrair somente valores efetivamente visíveis no arquivo.
- Não deduzir, corrigir, completar ou inventar informações.
- Quando não encontrar um campo ou não houver segurança para extraí-lo, retorná-lo vazio na saída do BDA; a API o converterá para `null` no JSON público.
- Manter a classificação como `UNKNOWN` quando não for possível reconhecer o tipo.
- A presença de CPF, nome ou outro dado isolado não transforma um arquivo em documento de identidade válido.

O detalhamento funcional e o contrato lógico do Blueprint estão em [Blueprint BDA de documentos de identidade](../blueprint-bda-documentos-identidade.md).

## Saída técnica do BDA

A consulta de status aponta primeiro para `job_metadata.json`. A Lambda lê o `custom_output_path` desse metadado e somente então mapeia o `inference_result` para o JSON público. A saída padrão e os metadados brutos permanecem no S3 para rastreabilidade.
