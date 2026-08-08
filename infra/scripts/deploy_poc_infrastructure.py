"""Orquestra o deploy local da PoC sem gravar credenciais no repositório."""

from __future__ import annotations

import argparse
import secrets
from pathlib import Path

from provision_bda_resources import existing_bda_resources
from script_utils import REPOSITORY_ROOT, command_environment, find_tool, run, terraform_cli, write_local_json


def npm_cli() -> str:
    return find_tool("npm")


def build_backend(npm: str) -> None:
    backend = REPOSITORY_ROOT / "backend"
    run([npm, "ci"], cwd=backend)
    run([npm, "run", "build:lambda"], cwd=backend)


def build_frontend(npm: str) -> None:
    frontend = REPOSITORY_ROOT / "frontend"
    run([npm, "ci"], cwd=frontend)
    run([npm, "run", "build"], cwd=frontend)


def read_or_create_access_key(variables_file: Path) -> str:
    if variables_file.is_file():
        import json

        previous = json.loads(variables_file.read_text(encoding="utf-8"))
        if isinstance(previous.get("poc_access_key"), str) and previous["poc_access_key"]:
            return previous["poc_access_key"]
    return secrets.token_urlsafe(24)


def resolve_bda_resources(profile: str, region: str) -> dict[str, str]:
    """Obtém o BDA previamente provisionado sem criar ou atualizá-lo."""
    existing = existing_bda_resources(profile, region)
    if existing:
        return existing
    raise RuntimeError(
        "Os recursos BDA da PoC ainda não existem. Para criá-los explicitamente, execute "
        "provision_bda_resources.py; depois execute este comando novamente."
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Valida ou aplica a infraestrutura da PoC.")
    parser.add_argument("--profile", default="default", help="Perfil já configurado no AWS CLI.")
    parser.add_argument("--region", default="us-east-1", help="Região AWS da PoC.")
    parser.add_argument("--apply", action="store_true", help="Cria ou atualiza recursos AWS após o plano.")
    args = parser.parse_args()

    terraform_directory = REPOSITORY_ROOT / "infra" / "terraform"
    variables_file = terraform_directory / "poc.auto.tfvars.json"
    environment = command_environment(args.profile, args.region)
    npm = npm_cli()
    terraform = terraform_cli()

    # Falha antes de qualquer alteração caso o perfil local seja inválido.
    run([find_tool("aws", (Path(r"C:\Program Files\Amazon\AWSCLIV2\aws.exe"),)), "sts", "get-caller-identity", "--profile", args.profile, "--region", args.region, "--no-cli-pager"], env=environment)

    build_backend(npm)
    bda = resolve_bda_resources(args.profile, args.region)
    account_id = run(
        [find_tool("aws", (Path(r"C:\Program Files\Amazon\AWSCLIV2\aws.exe"),)), "sts", "get-caller-identity", "--profile", args.profile, "--region", args.region, "--query", "Account", "--output", "text", "--no-cli-pager"],
        env=environment,
        capture_output=True,
    ).stdout.strip()
    if not account_id.isdigit() or len(account_id) != 12:
        raise RuntimeError("Não foi possível identificar a conta AWS do perfil informado.")

    variables = {
        "name_suffix": f"poc{account_id[-8:]}",
        "bda_project_arn": bda["BDA_PROJECT_ARN"],
        "bda_profile_arn": f"arn:aws:bedrock:{args.region}:{account_id}:data-automation-profile/us.data-automation-v1",
        "poc_access_key": read_or_create_access_key(variables_file),
    }
    write_local_json(variables_file, variables)

    build_frontend(npm)
    run([terraform, "init"], cwd=terraform_directory, env=environment)
    run([terraform, "fmt", "-recursive"], cwd=terraform_directory, env=environment)
    run([terraform, "validate"], cwd=terraform_directory, env=environment)
    if not args.apply:
        run([terraform, "plan"], cwd=terraform_directory, env=environment)
        print("Plano concluído. Execute novamente com --apply para criar os recursos.")
        return

    initial_plan = terraform_directory / "poc-infrastructure.tfplan"
    run([terraform, "plan", f"-out={initial_plan}"], cwd=terraform_directory, env=environment)
    run([terraform, "apply", str(initial_plan)], cwd=terraform_directory, env=environment)
    api_url = run([terraform, "output", "-raw", "api_url"], cwd=terraform_directory, env=environment, capture_output=True).stdout.strip()
    (REPOSITORY_ROOT / "frontend" / ".env.local").write_text(f"VITE_API_URL={api_url}\n", encoding="utf-8")
    build_frontend(npm)
    frontend_plan = terraform_directory / "poc-frontend.tfplan"
    run([terraform, "plan", f"-out={frontend_plan}"], cwd=terraform_directory, env=environment)
    run([terraform, "apply", str(frontend_plan)], cwd=terraform_directory, env=environment)
    print("Deploy concluído.")
    print("A API key foi criada ou reutilizada somente em infra/terraform/poc.auto.tfvars.json (arquivo ignorado pelo Git).")


if __name__ == "__main__":
    main()
