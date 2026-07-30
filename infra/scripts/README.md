# Scripts locais de infraestrutura

Todos os scripts operacionais da PoC ficam nesta pasta e são escritos em Python.
Eles não recebem, não persistem e não exibem credenciais AWS. Use um perfil já
configurado no AWS CLI.

- `verify_aws_profile.py`: confirma que o AWS CLI e o perfil local conseguem acessar a conta.
- `provision_bda_resources.py`: cria ou atualiza o projeto e os Blueprints do Bedrock Data Automation a partir dos schemas em [`../bda`](../bda/README.md).
- `deploy_poc_infrastructure.py`: prepara backend e front, executa Terraform e publica a PoC quando usado com `--apply`; não cria nem altera o BDA.
- `script_utils.py`: utilitários internos compartilhados; não deve ser executado diretamente.

## Preparação local

```powershell
py -m venv infra/scripts/.venv
infra/scripts/.venv/Scripts/python.exe -m pip install -r infra/scripts/requirements.txt
infra/scripts/.venv/Scripts/python.exe infra/scripts/verify_aws_profile.py --profile devplace --region us-east-1
```

## Plano e deploy

```powershell
# Criação explícita do BDA — necessária apenas no primeiro deploy ou ao alterar Blueprints.
infra/scripts/.venv/Scripts/python.exe infra/scripts/provision_bda_resources.py --profile devplace --region us-east-1

# Apenas consulta recursos BDA existentes e mostra o plano Terraform: não cria nem altera recursos AWS.
infra/scripts/.venv/Scripts/python.exe infra/scripts/deploy_poc_infrastructure.py --profile devplace --region us-east-1

# Cria ou atualiza somente os recursos Terraform. Use somente após revisar o plano.
infra/scripts/.venv/Scripts/python.exe infra/scripts/deploy_poc_infrastructure.py --profile devplace --region us-east-1 --apply
```

Com `--apply`, o script gera e aplica um plano Terraform salvo. Após obter a URL
da API, ele gera um segundo plano, limitado à publicação dos arquivos estáticos
do front no S3, e aplica esse plano salvo. Os arquivos de plano são locais e
ignorados pelo Git.

`poc.auto.tfvars.json`, `terraform.tfstate`, `.env.local` e a massa sintética
são arquivos locais ignorados pelo Git. A API key temporária da PoC fica apenas
em `infra/terraform/poc.auto.tfvars.json`; ela não é mostrada pelos scripts.

> A API key exibida no front é uma proteção mínima de PoC. Para produção, ela
> deve ser substituída por autenticação apropriada e armazenamento de segredo
> gerenciado.
