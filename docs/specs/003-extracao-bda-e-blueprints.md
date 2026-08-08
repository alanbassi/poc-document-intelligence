# Spec 003 — Extração com BDA

## Objetivo

Usar um único projeto BDA com Blueprints equivalentes para PDF e imagem, extraindo o tipo e os campos aplicáveis a cada documento suportado de PDF, PNG ou JPG/JPEG.

## Regras

- O BDA recebe o arquivo no S3 e produz a saída no S3.
- A API inicia o processamento assíncrono e lê a saída ao final.
- A API adapta a saída estruturada ao JSON público, usa a saída OCR padrão do BDA como fallback conservador e não executa um motor OCR próprio nem completa dados ausentes por suposição.

## Configuração do Blueprint

Os schemas versionados dos Blueprints ficam em `infra/bda/`, junto dos demais artefatos operacionais de infraestrutura. O script `infra/scripts/provision_bda_resources.py` os lê diretamente dessa pasta; mover os arquivos não altera o projeto ou os Blueprints já criados na AWS.

O Blueprint não é somente o JSON de resposta. Ele é a configuração que orienta o BDA sobre **o que extrair**, **como interpretar cada valor** e **como estruturar a saída**.

Será criado um único projeto BDA da PoC e uma única configuração lógica de campos. Como o BDA diferencia a modalidade `DOCUMENT` da modalidade `IMAGE`, essa configuração é aplicada em dois Blueprints físicos equivalentes: `poc-identity-document` para PDF e `poc-identity-image` para PNG/JPG/JPEG. Os dois ficam associados ao projeto; ao receber o arquivo, o BDA escolhe o Blueprint compatível com sua modalidade.

### Campos configurados

| Campo | Tipo | Regra de extração |
|---|---|---|
| `documentType` | enum | Tipos suportados, incluindo `CARTAO_DO_CIDADAO`; identifica apenas o tipo aparente e não certifica validade. |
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
- Manter a classificação como `DESCONHECIDO` quando não for possível reconhecer o tipo.
- A presença de CPF, nome ou outro dado isolado não transforma um arquivo em documento de identidade válido.

O detalhamento funcional e o contrato lógico do Blueprint estão em [Blueprint BDA de documentos de identidade](../blueprint-bda-documentos-identidade.md).

## Tipos adicionais publicados

A [Spec 016](016-certidao-de-casamento.md) atualiza os dois schemas de Blueprint para incluir `CERTIDAO_DE_CASAMENTO` e os campos do objeto `marriage`. A configuração está aplicada no projeto BDA e na Lambda da AWS.

A [Spec 017](017-novos-tipos-documentais.md) aplica a mesma atualização coordenada para título de eleitor, alistamento militar, comprovante de residência e CRM. Os tipos adicionais não foram adicionados apenas ao prompt: contrato, mapeador, massa sintética e testes evoluíram juntos.

A [Spec 018](018-cartao-do-cidadao.md) acrescenta quatro campos ao Blueprint: número principal, número da via, data de emissão e emissor do Cartão do Cidadão. Eles são extraídos somente quando o cartão for identificado, sem atribuir significado ao número sem rótulo explícito.

A [Spec 019](019-rg-frente-e-verso.md) restringe a leitura de `rg` ao contexto explícito de `REGISTRO GERAL`, `RG` ou rótulo equivalente. Isso evita que um número auxiliar da frente de uma carteira entre em conflito com o RG do verso.

A [Spec 020](020-ctps-fisica-e-digital.md) inclui os campos `workCardFormat`, `workCardNumber`, `workCardSeries`, `workCardState` e `workCardIssueDate`, extraídos apenas de uma CTPS claramente identificada.

## Saída técnica do BDA

A consulta de status aponta primeiro para `job_metadata.json`. A Lambda lê o `custom_output_path` desse metadado e somente então mapeia o `inference_result` para o JSON público. A saída padrão e os metadados brutos permanecem no S3 para rastreabilidade.
