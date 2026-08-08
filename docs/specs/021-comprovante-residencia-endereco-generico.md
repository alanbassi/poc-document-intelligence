# Spec 021 - Comprovante de residência por endereço genérico

## Status

Implementada e publicada na AWS em 08/08/2026. A validação com fatura real de energia em duas páginas retornou `COMPROVANTE_DE_RESIDENCIA`, com logradouro, número, cidade, UF e CEP. CPF e RG encontrados em página complementar não foram devolvidos.

Na mesma validação, a correção limitada de caracteres recuperou uma cidade que o OCR havia retornado com `0` no lugar de `O`; o valor final não continha dígitos.

## Objetivo

Reconhecer comprovantes de residência de diferentes emissores pelo bloco de endereço visível, sem criar regras por empresa.

## Regra

- Classificar como `COMPROVANTE_DE_RESIDENCIA` somente quando o OCR encontrar evidência de fatura, conta, cobrança ou serviço, além de logradouro, CEP e UF no mesmo bloco de texto.
- Nome do titular, emissor, emissão e vencimento são opcionais; o endereço é a informação prioritária.
- O emissor não participa da regra de classificação. Assim, a mesma regra atende energia, água, gás, telecomunicações, condomínio, banco e outros emissores sem uma lista de empresas.
- Não retornar valor, conta, código de cliente, linha digitável ou QR Code.
- Se o endereço não estiver claro, retornar `DESCONHECIDO` e não inventar campos.
- Em PDFs com texto nativo, a Lambda usa as linhas do próprio PDF como fallback. Isso preserva o bloco do titular e evita escolher o endereço institucional do emissor, que pode aparecer no cabeçalho.
- Quando o BDA não classificar a página, a Lambda aplica a regra determinística acima ao OCR padrão. CPF, RG e outros números isolados de páginas complementares não são devolvidos se o tipo final continuar `DESCONHECIDO`.
- Para o campo `residence.city`, a Lambda aplica correção determinística limitada a trocas comuns de OCR (`0/1/5` por `O/I/S`) e recompõe uma letra isolada ao fim de uma palavra. Se ainda houver dígitos após essa correção, usa o OCR padrão quando ele for válido; caso contrário, retorna `null`.
- Na reconciliação de endereço, o valor estruturado do BDA é a fonte principal quando estiver válido. O OCR padrão só o substitui quando houver sinal objetivo de falha, como dígito em campo textual ou palavra visualmente quebrada. Em conflito sem esses sinais, a PoC escolhe o BDA em vez de retornar `null`.

- Para o bairro, a Lambda também corrige de forma determinística a leitura OCR `VII A` (ou equivalente com `1`) para `VILA`. A regra é restrita a esse padrão conhecido em texto de endereço; ela não infere bairros novos nem afeta outros campos.
- Em faturas que exibem endereço institucional e endereço do destinatário, a Lambda prioriza o bloco próximo ao rótulo de endereço do cliente. Um `street` é rejeitado como inválido quando mistura sinais de cabeçalho institucional, como CEP, CNPJ, nome do emissor ou extensão anormal. Nesse caso, o fallback tenta somente o bloco do destinatário; se ele não for identificável, o campo retorna `null`.
- A abreviação `R` só é considerada logradouro quando for uma palavra isolada (`R`, `R.` ou `RUA`). Ela nunca pode corresponder ao início de outra palavra, como `Regime`; essa proteção evita que texto fiscal seja usado como endereço.
- Quando o BDA retornar um logradouro diferente do bloco OCR identificado como endereço do destinatário, a Lambda prioriza o OCR somente se os dois apontarem para o mesmo CEP. Esse é um sinal objetivo de que o campo estruturado selecionou o endereço institucional da emissora; sem a coincidência de CEP, o valor do BDA permanece.
- Em documentos com mais de um CEP, o CEP estruturado do BDA também direciona a busca do bloco OCR. A Lambda não escolhe simplesmente o último endereço lido, pois ele pode ser o rodapé institucional da emissora.
- O CEP no OCR pode ser escrito com hífen, espaço ou sem separador; a normalização compara sempre os oito dígitos antes de decidir a origem do endereço.

## Contrato

O objeto `residence` continua com endereço e pode incluir `issuer`, `issueDate`, `dueDate` e `referenceMonth` quando explicitamente visíveis.

O `referenceMonth` é a informação temporal prioritária para a atualidade do comprovante. `dueDate` é opcional e segue a regra conservadora da Spec 028.

## Critérios de aceite

- Fatura sintética de qualquer emissor com endereço, CEP e UF retorna `COMPROVANTE_DE_RESIDENCIA`.
- Um endereço completo sem evidência de fatura, conta, cobrança ou serviço não é classificado como comprovante.
- Rua, número, cidade, UF e CEP são preenchidos quando legíveis.
- Uma fatura sem endereço não é classificada como comprovante.
- Uma fatura com endereço da empresa e do destinatário devolve o endereço do destinatário, sem concatenar os dois blocos.

## LGPD

O processamento devolve somente os campos de endereço definidos no contrato; dados financeiros e identificadores de cobrança permanecem fora do JSON.
