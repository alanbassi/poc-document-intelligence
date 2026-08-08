# Spec 002 — Tipos de documento

O BDA identifica, quando possível, `RG`, `CIN`, `CPF`, `CNH`, `PASSAPORTE`, `CERTIDAO_DE_CASAMENTO`, `CERTIDAO_DE_UNIAO_ESTAVEL`, `TITULO_DE_ELEITOR`, `ALISTAMENTO_MILITAR`, `COMPROVANTE_DE_RESIDENCIA`, `CRM`, `CARTAO_DO_CIDADAO` ou `CTPS`.

Se não conseguir identificar o tipo, a API devolve `documentType: "DESCONHECIDO"` e mantém os campos não encontrados como `null`. A identificação serve apenas para organizar a leitura do PDF ou imagem; não certifica o documento.

## Tipos adicionais publicados

A [Spec 016](016-certidao-de-casamento.md) e a [Spec 022](022-certidao-uniao-estavel.md) adicionam `CERTIDAO_DE_CASAMENTO` e `CERTIDAO_DE_UNIAO_ESTAVEL`. A classificação continua sendo apenas aparente: ela não prova autenticidade, estado civil ou validade jurídica.

A [Spec 017](017-novos-tipos-documentais.md) adiciona `TITULO_DE_ELEITOR`, `ALISTAMENTO_MILITAR`, `COMPROVANTE_DE_RESIDENCIA` e `CRM`. Eles estão disponíveis na versão hospedada após a aplicação coordenada de Blueprint e API.

A [Spec 018](018-cartao-do-cidadao.md) adiciona `CARTAO_DO_CIDADAO` para cartão identificado visualmente por “Cartão do Cidadão” e Caixa. Ele nunca deve ser classificado como `CIN` ou `RG` apenas por conter um número.

A [Spec 020](020-ctps-fisica-e-digital.md) adiciona `CTPS` para Carteira de Trabalho e Previdência Social física ou digital claramente identificada. Um contrato de trabalho isolado não é classificado como CTPS.
