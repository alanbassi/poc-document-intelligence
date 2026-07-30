"""Utilitários compartilhados pelos scripts locais de infraestrutura.

Estes scripts usam somente o perfil já configurado no AWS CLI. Credenciais não
devem ser informadas como argumentos nem registradas em arquivos do projeto.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any, Sequence

REPOSITORY_ROOT = Path(__file__).resolve().parents[2]


def find_tool(name: str, fallback_paths: Sequence[Path] = ()) -> str:
    """Localiza uma ferramenta sem executar comandos pelo shell."""
    discovered = shutil.which(name)
    if discovered:
        return discovered

    for path in fallback_paths:
        if path.is_file():
            return str(path)

    raise RuntimeError(f"{name} não está instalado ou não está disponível no PATH.")


def aws_cli() -> str:
    return find_tool("aws", (Path(r"C:\Program Files\Amazon\AWSCLIV2\aws.exe"),))


def terraform_cli() -> str:
    local_app_data = os.environ.get("LOCALAPPDATA", "")
    fallback = Path(local_app_data) / "Microsoft" / "WinGet" / "Packages" / "Hashicorp.Terraform_Microsoft.Winget.Source_8wekyb3d8bbwe" / "terraform.exe"
    return find_tool("terraform", (fallback,))


def command_environment(profile: str, region: str) -> dict[str, str]:
    environment = os.environ.copy()
    environment["AWS_PROFILE"] = profile
    environment["AWS_REGION"] = region
    environment["AWS_DEFAULT_REGION"] = region
    return environment


def run(command: Sequence[str], *, cwd: Path | None = None, env: dict[str, str] | None = None, capture_output: bool = False) -> subprocess.CompletedProcess[str]:
    """Executa comando sem shell e interrompe em caso de erro.

    Não registra a linha de comando, evitando expor valores sensíveis caso um
    comando futuro receba dados sigilosos por engano.
    """
    return subprocess.run(
        list(command),
        check=True,
        cwd=cwd,
        env=env,
        text=True,
        capture_output=capture_output,
    )


def aws_json(arguments: Sequence[str], *, profile: str, region: str) -> dict[str, Any]:
    completed = run(
        [aws_cli(), *arguments, "--profile", profile, "--region", region, "--output", "json", "--no-cli-pager"],
        env=command_environment(profile, region),
        capture_output=True,
    )
    return json.loads(completed.stdout)


def write_local_json(path: Path, content: dict[str, Any]) -> None:
    """Grava configuração local, que deve estar listada no .gitignore."""
    path.write_text(f"{json.dumps(content, indent=2)}\n", encoding="utf-8")
