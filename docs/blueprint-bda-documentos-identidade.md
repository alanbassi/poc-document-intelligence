# Blueprint BDA — documentos da PoC

## O que é

O Blueprint é a configuração usada pelo Amazon Bedrock Data Automation (BDA) para ler um arquivo e organizar as informações encontradas. Ele **não é apenas o retorno**: define os campos a procurar, as regras de extração e a estrutura da resposta.

Ele pertence ao projeto BDA da PoC e atende RG, CIN, CPF, CNH, passaporte, certidões de casamento e de união estável, título de eleitor, alistamento militar, comprovante de residência, CRM, Cartão do Cidadão e CTPS física ou digital em PDF, PNG ou JPG/JPEG. A AWS separa Blueprint de `DOCUMENT` e de `IMAGE`; por isso, o repositório mantém dois Blueprints físicos com este mesmo contrato: um para PDF e outro para PNG/JPG/JPEG. Para a PoC, eles representam uma única configuração lógica de extração.

As [Specs 016, 017 e 018](specs/README.md) registram a ampliação do Blueprint para certidão de casamento, título de eleitor, alistamento militar, comprovante de residência, CRM e Cartão do Cidadão. Os dois Blueprints e o projeto BDA já estão aplicados na AWS.

Os schemas técnicos versionados ficam em [`infra/bda`](../infra/bda/README.md) e são aplicados pelo script de infraestrutura.

```text
Arquivo no S3
  → Projeto BDA seleciona o Blueprint compatível
  → BDA extrai os campos definidos
  → Saída estruturada no S3
  → Lambda normaliza e devolve o JSON público
```

## Campos definidos

| Campo | Descrição |
|---|---|
| `documentType` | Tipo aparente de todos os documentos suportados, incluindo `CERTIDAO_DE_UNIAO_ESTAVEL`, `CARTAO_DO_CIDADAO` e `CTPS`. |
| `fullName` | Nome completo visível. |
| `cpf` | CPF visível. |
| `rg` | Número de RG visível. |
| `cnh` | Número de registro da CNH visível. |
| `passportNumber` | Número do passaporte visível. |
| `birthDate` | Data de nascimento visível. |
| `issuingAuthority` | Órgão emissor, quando visível. |
| `state` | UF do órgão emissor, quando visível. |
| `voterMunicipality` | Município de domicílio eleitoral do título, somente quando visível; não é inferido pela zona ou UF. |
| `citizenCardNumber` | Número principal do Cartão do Cidadão, sem classificar o identificador. |
| `citizenCardIssueNumber` | Número da via visualmente separado, sem concatenar ao número principal. |
| `citizenCardIssueDate` | Data explicitamente associada à emissão do cartão. |
| `citizenCardIssuer` | Emissor visível, como `CAIXA`. |
| `workCardFormat` | `FISICA` ou `DIGITAL` para uma CTPS claramente identificada. |
| `workCardNumber`, `workCardSeries`, `workCardState`, `workCardIssueDate` | Dados da caderneta física quando visíveis. |

Os schemas atuais possuem 45 campos. A lista completa e o contrato público canônico estão em [Spec 001](specs/001-contrato-json-e-modelo-de-dominio.md) e nos schemas versionados em [`infra/bda`](../infra/bda/README.md); esta página é uma visão funcional, não uma segunda fonte de verdade do schema.

## Regras de extração

- Ler somente dados visíveis no arquivo enviado.
- Não inferir, completar ou inventar valores.
- Quando o valor não existir, estiver ilegível ou não se aplicar ao tipo de documento, deixá-lo ausente na saída da extração. A Lambda devolve esse campo como `null` no JSON público.
- Usar `DESCONHECIDO` se o tipo do documento não puder ser identificado.
- A extração não valida autenticidade, não aprova documentos e não toma decisões de negócio. Um CPF encontrado isoladamente não torna o arquivo um documento válido.

## Contrato lógico da saída

O exemplo abaixo documenta a saída que esperamos do Blueprint. É um contrato lógico para configuração e testes; a representação técnica armazenada ou exportada pelo console/API do BDA pode possuir metadados próprios do serviço.

```json
{
  "documentType": "RG | CIN | CPF | CNH | PASSAPORTE | CERTIDAO_DE_CASAMENTO | CERTIDAO_DE_UNIAO_ESTAVEL | TITULO_DE_ELEITOR | ALISTAMENTO_MILITAR | COMPROVANTE_DE_RESIDENCIA | CRM | CARTAO_DO_CIDADAO | CTPS | DESCONHECIDO",
  "fullName": "texto extraído ou vazio",
  "cpf": "texto extraído ou vazio",
  "rg": "texto extraído ou vazio",
  "cnh": "texto extraído ou vazio",
  "passportNumber": "texto extraído ou vazio",
  "birthDate": "data extraída ou vazia",
  "issuingAuthority": "texto extraído ou vazio",
  "state": "texto extraído ou vazio"
}
```

O BDA pode retornar referências, blocos e metadados adicionais. Eles ficam na saída bruta no S3; a API utiliza somente os campos acima para montar o contrato público definido na [Spec 001](specs/001-contrato-json-e-modelo-de-dominio.md).

## Contrato planejado para certidão de casamento

Com a implementação da Spec 016, `documentType` também aceita `CERTIDAO_DE_CASAMENTO` e o contrato público possui o objeto `marriage`, com os nomes das duas pessoas, data do casamento e dados de registro quando visíveis. A extração não escolhe um dos nomes como `fullName`, nem infere relação, estado civil ou validade jurídica.

A [Spec 017](specs/017-novos-tipos-documentais.md) inclui os tipos `TITULO_DE_ELEITOR`, `ALISTAMENTO_MILITAR`, `COMPROVANTE_DE_RESIDENCIA` e `CRM`, com campos específicos para título, alistamento, endereço e registro profissional. A [Spec 018](specs/018-cartao-do-cidadao.md) acrescenta `CARTAO_DO_CIDADAO`, com número principal, emissão e emissor. Os campos estão configurados nos dois schemas versionados e aplicados no BDA.

Para `COMPROVANTE_DE_RESIDENCIA`, a classificação não depende do nome da empresa. O Blueprint procura uma fatura, conta ou outro indício de cobrança junto de um endereço do destinatário; se a classificação do BDA falhar, a Lambda aplica a mesma evidência ao OCR padrão, conforme a [Spec 021](specs/021-comprovante-residencia-endereco-generico.md).

A [Spec 020](specs/020-ctps-fisica-e-digital.md) inclui `CTPS` e os campos de identificação `workCard`. Vínculos, empresas e remuneração não fazem parte da extração desta etapa.

## Exemplo de resultado após a API

Depois da normalização da Lambda, o front recebe sempre o mesmo formato, com `null` para dados não encontrados:

```json
{
  "documentType": "CNH",
  "fullName": "JOÃO DA SILVA",
  "cpf": "12345678909",
  "rg": null,
  "cnh": "12345678900",
  "passportNumber": null,
  "birthDate": "1990-05-20",
  "issuingAuthority": "DETRAN",
  "state": "SP"
}
```
