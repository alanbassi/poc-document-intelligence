# Spec 020 - CTPS física e digital

## Status

Implementada e publicada na AWS.

## Objetivo

Adicionar a Carteira de Trabalho e Previdência Social ao escopo da PoC, aceitando tanto a caderneta física quanto exportações, PDFs ou capturas da CTPS Digital.

## Escopo

- Classificar o arquivo como `CTPS` apenas quando a carteira física ou a CTPS Digital estiver claramente identificada.
- Devolver nome, CPF e data de nascimento nos campos de nível raiz somente quando visíveis.
- Devolver os dados próprios da carteira em `workCard`:
  - `format`: `FISICA`, `DIGITAL` ou `null`;
  - `number`, `series`, `state` e `issueDate`, apenas quando visíveis.
- Para CTPS Digital, o CPF continua sendo o identificador da pessoa; número e série da caderneta física devem ficar como `null` quando não forem visíveis.
- Não extrair vínculos trabalhistas nesta etapa.

Quando o classificador geral do BDA vier vazio ou desconhecido, a Lambda classifica como `CTPS` se o próprio BDA tiver extraído `workCardFormat` ou se o OCR padrão contiver um cabeçalho explícito de CTPS: `CARTEIRA DE TRABALHO E PREVIDÊNCIA SOCIAL`, `CTPS` ou `CARTEIRA DE TRABALHO DIGITAL`. Esse fallback não usa CPF, CNPJ, contratos ou textos genéricos como evidência.

Quando esse fallback classifica o arquivo como CTPS, a Lambda não devolve números auxiliares como `rg`, `cnh` ou passaporte. Os campos específicos permanecem `null` se não foram lidos com segurança pelo Blueprint.

Para um PDF com múltiplas páginas, uma CTPS reconhecida por cabeçalho explícito tem precedência sobre uma classificação isolada de RG em página interna. Assim, um número auxiliar não transforma a carteira inteira em RG ou em `DESCONHECIDO`.

Quando a série vier visualmente concatenada à UF, como `00012-SP`, a Lambda separa `series: "00012"` e `state: "SP"`.

## Contrato

```json
{
  "documentType": "CTPS",
  "fullName": "texto visível ou null",
  "cpf": "somente dígitos ou null",
  "birthDate": "YYYY-MM-DD ou null",
  "workCard": {
    "format": "FISICA | DIGITAL | null",
    "number": "somente dígitos ou null",
    "series": "texto visível ou null",
    "state": "UF ou null",
    "issueDate": "YYYY-MM-DD ou null"
  }
}
```

Campos que não se aplicam continuam nulos no contrato público e o frontend omite valores nulos da visualização.

## Vínculos trabalhistas fora deste recorte

Páginas da CTPS podem conter vários vínculos, empresas, CNPJ, cargo, remuneração e datas. Eles não entram nesta versão porque o Blueprint do BDA suporta campos simples e listas de valores simples, mas não uma lista estruturada de objetos que preserve com segurança a associação entre cada empresa, cargo e período. Não será feita uma associação por posição ou por inferência.

Uma spec futura poderá introduzir `employmentRecords` após definir uma estratégia de extração e validação específica. Salário fica explicitamente fora desse futuro contrato inicial.

## Critérios de aceite

- CTPS física sintética retorna `documentType: CTPS`, `workCard.format: FISICA` e seus campos de identificação visíveis.
- CTPS Digital sintética retorna `documentType: CTPS`, `workCard.format: DIGITAL`, CPF visível quando presente e os campos físicos nulos.
- O mapeador não classifica um comprovante, contrato isolado ou documento com CPF como CTPS sem identificação clara.
- Os documentos existentes não sofrem regressão nos testes.

## Segurança e LGPD

- A CTPS e a CTPS Digital podem conter histórico profissional, empregadores, CNPJ, cargo, endereço e remuneração. Esta etapa minimiza o retorno aos campos de identificação da carteira.
- Vínculos e salários não são registrados em logs, massa de teste nem JSON público desta versão.
- A massa automatizada usa apenas documentos sintéticos com marca de não validade.
