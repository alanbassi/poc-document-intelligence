# Roteiro de teste da extração

Use apenas arquivos sintéticos ou formalmente autorizados. A PoC lê informações; ela não valida autenticidade ou aprova documentos.

| Caso | Arquivo | Resultado esperado |
|---|---|---|
| 01 | RG em PDF, até cinco páginas | `documentType: RG` e campos visíveis preenchidos. |
| 02 | CIN em PDF, até cinco páginas | `documentType: CIN` e campos visíveis preenchidos. |
| 03 | CNH em JPG/PNG | `documentType: CNH` e número de CNH quando legível. |
| 04 | CPF ou comprovante com CPF | CPF extraído somente se visível; o tipo pode ser `CPF` ou `DESCONHECIDO`. |
| 05 | Passaporte em imagem | `documentType: PASSAPORTE` e número quando legível. |
| 06 | Arquivo não reconhecido | `documentType: DESCONHECIDO`; nenhum dado é inventado. |
| 07 | PDF com três páginas | Rejeitado antes de chamar o BDA. |
| 08 | Formato não suportado | Rejeitado antes do upload. |
| 09 (após Spec 016) | Certidão de casamento em PDF ou imagem | `documentType: CERTIDAO_DE_CASAMENTO`; nomes e dados de registro somente quando visíveis. |
| 10 (após Spec 017) | Título de eleitor | `documentType: TITULO_DE_ELEITOR`; número, zona e seção somente quando visíveis. |
| 11 (após Spec 017) | Alistamento militar | `documentType: ALISTAMENTO_MILITAR`; número somente quando visível. |
| 12 (após Spec 017) | Comprovante de residência | `documentType: COMPROVANTE_DE_RESIDENCIA`; endereço extraído, sem comprovar residência. |
| 13 (após Spec 017) | Carteira ou documento CRM | `documentType: CRM`; número e UF somente quando visíveis. |
| 14 (após Spec 018) | Cartão do Cidadão | `documentType: CARTAO_DO_CIDADAO`; nome, número principal, emissão e emissor somente quando visíveis; código auxiliar não é RG. |
| 15 (após Spec 019) | RG com frente e verso | Número sem rótulo na frente não preenche `rg`; valor associado a `REGISTRO GERAL` no verso é devolvido. |

Para cada teste, compare visualmente o arquivo com o JSON, registre campos incorretos e anote o tempo percebido. Não copie CPF, nome completo ou o JSON para planilhas, tickets ou logs sem a autorização aplicável.
