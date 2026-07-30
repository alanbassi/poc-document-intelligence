# Blueprint BDA — documentos de identidade

## O que é

O Blueprint é a configuração usada pelo Amazon Bedrock Data Automation (BDA) para ler um arquivo e organizar as informações encontradas. Ele **não é apenas o retorno**: define os campos a procurar, as regras de extração e a estrutura da resposta.

Ele pertence ao projeto BDA da PoC e atende RG, CIN, CPF, CNH e passaporte em PDF, PNG ou JPG/JPEG. A AWS separa Blueprint de `DOCUMENT` e de `IMAGE`; por isso, o repositório mantém dois Blueprints físicos com este mesmo contrato: um para PDF e outro para PNG/JPG/JPEG. Para a PoC, eles representam uma única configuração lógica de extração.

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
| `documentType` | Tipo aparente: `RG`, `CIN`, `CPF`, `CNH`, `PASSPORT` ou `UNKNOWN`. |
| `fullName` | Nome completo visível. |
| `cpf` | CPF visível. |
| `rg` | Número de RG visível. |
| `cnh` | Número de registro da CNH visível. |
| `passportNumber` | Número do passaporte visível. |
| `birthDate` | Data de nascimento visível. |
| `issuingAuthority` | Órgão emissor, quando visível. |
| `state` | UF do órgão emissor, quando visível. |

## Regras de extração

- Ler somente dados visíveis no arquivo enviado.
- Não inferir, completar ou inventar valores.
- Quando o valor não existir, estiver ilegível ou não se aplicar ao tipo de documento, deixá-lo ausente na saída da extração. A Lambda devolve esse campo como `null` no JSON público.
- Usar `UNKNOWN` se o tipo do documento não puder ser identificado.
- A extração não valida autenticidade, não aprova documentos e não toma decisões de negócio. Um CPF encontrado isoladamente não torna o arquivo um documento válido.

## Contrato lógico da saída

O exemplo abaixo documenta a saída que esperamos do Blueprint. É um contrato lógico para configuração e testes; a representação técnica armazenada ou exportada pelo console/API do BDA pode possuir metadados próprios do serviço.

```json
{
  "documentType": "RG | CIN | CPF | CNH | PASSPORT | UNKNOWN",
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
