# Roteiro de teste da extração

Use apenas arquivos sintéticos ou formalmente autorizados. A PoC lê informações; ela não valida autenticidade ou aprova documentos.

| Caso | Arquivo | Resultado esperado |
|---|---|---|
| 01 | RG em PDF, até duas páginas | `documentType: RG` e campos visíveis preenchidos. |
| 02 | CIN em PDF, até duas páginas | `documentType: CIN` e campos visíveis preenchidos. |
| 03 | CNH em JPG/PNG | `documentType: CNH` e número de CNH quando legível. |
| 04 | CPF ou comprovante com CPF | CPF extraído somente se visível; o tipo pode ser `CPF` ou `UNKNOWN`. |
| 05 | Passaporte em imagem | `documentType: PASSPORT` e número quando legível. |
| 06 | Arquivo não reconhecido | `documentType: UNKNOWN`; nenhum dado é inventado. |
| 07 | PDF com três páginas | Rejeitado antes de chamar o BDA. |
| 08 | Formato não suportado | Rejeitado antes do upload. |

Para cada teste, compare visualmente o arquivo com o JSON, registre campos incorretos e anote o tempo percebido. Não copie CPF, nome completo ou o JSON para planilhas, tickets ou logs sem a autorização aplicável.
