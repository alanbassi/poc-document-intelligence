# Spec 016 - Leitura de certidão de casamento

## Status

Implementada e publicada na AWS. Tipos, mapeador, OpenAPI, massa sintética e schemas versionados foram atualizados; os dois Blueprints e a Lambda já processam certidões de casamento.

## Objetivo

Aceitar certidão de casamento brasileira em PDF, PNG ou JPG/JPEG e devolver, quando visíveis, os dados estruturados da certidão. A leitura continua sendo apenas de extração: não valida autenticidade, estado civil, vínculo entre pessoas ou validade jurídica.

## Escopo

- Incluir `CERTIDAO_DE_CASAMENTO` como valor de `documentType`.
- Manter os formatos e limites existentes: PDF de até cinco páginas, PNG ou JPG/JPEG.
- Extrair os nomes das duas pessoas, a data do casamento e os dados de registro quando efetivamente visíveis.
- Preservar os campos já existentes para os documentos de identidade.
- Não preencher os campos superiores de titular de identidade (`fullName`, CPF, RG, CNH, passaporte, nascimento, órgão emissor e UF) para certidão de casamento; os dados próprios ficam somente em `marriage`.

## Contrato alvo

Para não usar `fullName` de maneira ambígua em um documento com duas pessoas, a certidão usará o objeto específico `marriage`. Em certidões, `fullName` permanece `null`, salvo decisão posterior explícita de adicionar uma regra para um único titular.

```json
{
  "documentType": "CERTIDAO_DE_CASAMENTO",
  "fullName": null,
  "cpf": null,
  "rg": null,
  "cnh": null,
  "passportNumber": null,
  "birthDate": null,
  "issuingAuthority": null,
  "state": null,
  "marriage": {
    "spouse1FullName": "texto visível ou null",
    "spouse2FullName": "texto visível ou null",
    "marriageDate": "YYYY-MM-DD ou null",
    "registryOffice": "texto visível ou null",
    "registrationNumber": "texto visível ou null",
    "book": "texto visível ou null",
    "sheet": "texto visível ou null",
    "term": "texto visível ou null"
  }
}
```

- `marriage` é `null` para os demais tipos de documento.
- Datas seguem `YYYY-MM-DD` quando a conversão for inequívoca; caso contrário, retornam `null`.
- CPF, RG ou outro identificador só são extraídos se estiverem visíveis. A presença deles não altera o tipo da certidão nem comprova sua validade.
- Nomes, datas e identificadores não podem ser deduzidos, completados ou combinados entre páginas quando houver conflito.
- `marriageDate` só pode receber uma data explicitamente associada ao casamento ou ao registro do casamento. Data de emissão, assinatura, autenticação ou selo da certidão não deve preencher esse campo.
- `term` só pode ser preenchido por um identificador acompanhado do rótulo de termo; menções textuais genéricas a “termo” não são um valor.

## Refinamento para certidões escaneadas

- O mapeador força os campos superiores ambíguos a `null` quando `documentType` for `CERTIDAO_DE_CASAMENTO`, mesmo que o BDA associe um cônjuge a `fullName`.
- A UF recebida pelo BDA é normalizada para a sigla oficial (`SÃO PAULO` → `SP`) nos tipos em que esse campo se aplica; para certidão, o campo superior `state` permanece `null`.
- Os Blueprints `DOCUMENT` e `IMAGE` distinguem data do casamento de data de emissão/certificação e exigem um identificador explícito para o termo.
- Uma certidão identificada sem `marriageDate` é uma leitura parcial candidata à revisão humana futura. A primeira PoC não cria fila, status nem tela de revisão manual.

## Implementação concluída localmente

1. Contrato, tipos TypeScript, mapeador e OpenAPI suportam `CERTIDAO_DE_CASAMENTO` e `marriage`.
2. Os dois schemas em `infra/bda/` incluem os campos da certidão e foram aplicados ao projeto e aos Blueprints BDA pelo script idempotente.
3. As instruções do Blueprint diferenciam certidão de casamento de documento de identidade e extraem somente os campos próprios dela.
4. O pré-processamento da Spec 015 permanece: PDF com texto nativo segue no fluxo `DOCUMENT`; PDF escaneado é renderizado e segue no fluxo `IMAGE`.
5. A massa sintética inclui PDF textual e PDF escaneado de certidão de casamento. O smoke da AWS valida os dois formatos de forma explícita, pois gera custo BDA.
6. A SPA apresenta o JSON estendido sem necessidade de nova tela.

## Critérios de aceite

- Certidão de casamento textual e sintética é classificada como `CERTIDAO_DE_CASAMENTO`.
- Certidão escaneada e sintética passa pelo pré-processamento da Spec 015 e chega ao Blueprint `IMAGE`.
- Os dois nomes e a data de casamento só são devolvidos quando visíveis e legíveis.
- Campo ausente, ilegível ou conflitante retorna `null`; a API não inventa dados.
- Para certidão, nenhum cônjuge é exposto no campo superior `fullName`.
- Data de emissão, assinatura ou autenticação não é retornada como `marriageDate`.
- RG, CIN, CPF, CNH e passaporte não sofrem regressão.
- O smoke test da AWS cobre ao menos uma certidão sintética e continua protegido por execução explícita, pois gera custo BDA.

## Segurança e LGPD

- Certidão de casamento contém dados pessoais de pelo menos duas pessoas. A finalidade e a autorização de privacidade devem cobrir todos os titulares cujos dados aparecem no arquivo, não apenas quem realizou o upload.
- Mantêm-se criptografia KMS, retenção curta e proibição de dados extraídos em logs. O arquivo original, imagens normalizadas e a saída BDA seguem os lifecycles já definidos.
- A PoC não deve usar certidões reais em massa de testes, Git, prints, tickets ou logs. Validações com arquivo real exigem autorização formal externa.
