# Terraform da PoC

Um único stack, na região `us-east-1`, cria somente S3, KMS, CloudFront, API Gateway HTTP API, Lambda, DynamoDB e permissões IAM mínimas.

## Pré-requisitos

- Terraform 1.8 ou superior;
- credenciais AWS configuradas para a conta da PoC;
- Node.js 22 ou superior;
- Python 3.11 ou superior para os scripts locais.

## Deploy

```powershell
# Na raiz do repositório: prepara a dependência Python uma única vez.
py -m venv infra/scripts/.venv
infra/scripts/.venv/Scripts/python.exe -m pip install -r infra/scripts/requirements.txt

# Criação explícita do BDA — necessária apenas no primeiro deploy ou ao alterar Blueprints.
infra/scripts/.venv/Scripts/python.exe infra/scripts/provision_bda_resources.py --profile devplace --region us-east-1

# Consulta recursos BDA existentes e mostra o plano Terraform, sem criar ou alterar recursos AWS.
infra/scripts/.venv/Scripts/python.exe infra/scripts/deploy_poc_infrastructure.py --profile devplace --region us-east-1

# Cria ou atualiza Lambda, API, S3, CloudFront, KMS e DynamoDB.
infra/scripts/.venv/Scripts/python.exe infra/scripts/deploy_poc_infrastructure.py --profile devplace --region us-east-1 --apply
```

O BDA é sempre provisionado explicitamente pelo script próprio. O deploy exige que ele já exista e nunca o cria ou atualiza. Sem `--apply`, o script não cria nem altera recursos AWS; com `--apply`, ele prepara backend e front, executa o plano e faz a publicação Terraform em duas etapas para incluir a URL da API no front. Ele cria ou reutiliza a API key local da PoC sem exibi-la no terminal.

Cada etapa de `--apply` usa um arquivo de plano Terraform salvo: a primeira cria a infraestrutura e a segunda publica os arquivos do front já configurados com a URL da API. Os dois arquivos são locais e ignorados pelo Git.

## Observações

- `terraform.tfvars`, `poc.auto.tfvars.json`, state e artefatos de build não entram no Git.
- A chave compartilhada da PoC é gerada localmente e fica em `poc.auto.tfvars.json`, como variável sensível do Terraform e variável de ambiente da Lambda. Ela não é exibida pelo script.
- A exclusão do bucket não é forçada pelo Terraform. Remova os arquivos temporários de forma consciente antes de executar `terraform destroy`.
