"""Cria ou atualiza o projeto e os Blueprints do Amazon Bedrock Data Automation."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from script_utils import REPOSITORY_ROOT

PROJECT_NAME = "poc-document-intelligence"
DOCUMENT_BLUEPRINT_NAME = "poc-identity-document"
IMAGE_BLUEPRINT_NAME = "poc-identity-image"
BDA_DIRECTORY = REPOSITORY_ROOT / "infra" / "bda"

STANDARD_OUTPUT_CONFIGURATION: dict[str, Any] = {
    "document": {
        "extraction": {"granularity": {"types": ["DOCUMENT"]}, "boundingBox": {"state": "DISABLED"}},
        "generativeField": {"state": "DISABLED"},
        "outputFormat": {"textFormat": {"types": ["PLAIN_TEXT"]}, "additionalFileFormat": {"state": "DISABLED"}},
    },
    "image": {
        "extraction": {"category": {"state": "ENABLED", "types": ["TEXT_DETECTION"]}, "boundingBox": {"state": "DISABLED"}},
        "generativeField": {"state": "DISABLED"},
    },
}


def bda_client(profile: str, region: str) -> Any:
    try:
        import boto3
    except ModuleNotFoundError as error:
        raise RuntimeError(
            "Dependência ausente. Execute: py -m pip install -r infra/scripts/requirements.txt"
        ) from error
    return boto3.Session(profile_name=profile, region_name=region).client("bedrock-data-automation")


def find_by_name(paginator: Any, result_key: str, name_key: str, expected_name: str, **kwargs: Any) -> dict[str, Any] | None:
    for page in paginator.paginate(**kwargs):
        for item in page.get(result_key, []):
            if item.get(name_key) == expected_name:
                return item
    return None


def ensure_blueprint(client: Any, *, name: str, blueprint_type: str, schema_file: str) -> str:
    schema = (BDA_DIRECTORY / schema_file).read_text(encoding="utf-8")
    existing = find_by_name(
        client.get_paginator("list_blueprints"),
        "blueprints",
        "blueprintName",
        name,
        resourceOwner="ACCOUNT",
    )
    if existing and existing.get("blueprintArn"):
        client.update_blueprint(blueprintArn=existing["blueprintArn"], blueprintStage="LIVE", schema=schema)
        return existing["blueprintArn"]

    response = client.create_blueprint(
        blueprintName=name,
        blueprintStage="LIVE",
        type=blueprint_type,
        schema=schema,
        tags=[{"key": "Project", "value": PROJECT_NAME}],
    )
    arn = response.get("blueprint", {}).get("blueprintArn")
    if not arn:
        raise RuntimeError(f"O BDA não retornou o ARN do Blueprint {name}.")
    return arn


def ensure_project(client: Any) -> str:
    existing = find_by_name(
        client.get_paginator("list_data_automation_projects"),
        "projects",
        "projectName",
        PROJECT_NAME,
        projectStageFilter="LIVE",
    )
    if existing and existing.get("projectArn"):
        return existing["projectArn"]

    response = client.create_data_automation_project(
        projectName=PROJECT_NAME,
        projectDescription="PoC for Brazilian personal-document extraction.",
        projectType="ASYNC",
        projectStage="LIVE",
        standardOutputConfiguration=STANDARD_OUTPUT_CONFIGURATION,
        tags=[{"key": "Project", "value": PROJECT_NAME}],
    )
    arn = response.get("projectArn")
    if not arn:
        raise RuntimeError("O BDA não retornou o ARN do projeto.")
    return arn


def existing_bda_resources(profile: str, region: str) -> dict[str, str] | None:
    """Obtém os ARNs existentes sem criar ou atualizar nenhum recurso BDA."""
    client = bda_client(profile, region)
    document_blueprint = find_by_name(
        client.get_paginator("list_blueprints"),
        "blueprints",
        "blueprintName",
        DOCUMENT_BLUEPRINT_NAME,
        resourceOwner="ACCOUNT",
    )
    image_blueprint = find_by_name(
        client.get_paginator("list_blueprints"),
        "blueprints",
        "blueprintName",
        IMAGE_BLUEPRINT_NAME,
        resourceOwner="ACCOUNT",
    )
    project = find_by_name(
        client.get_paginator("list_data_automation_projects"),
        "projects",
        "projectName",
        PROJECT_NAME,
        projectStageFilter="LIVE",
    )
    if not all((document_blueprint, image_blueprint, project)):
        return None

    document_arn = document_blueprint.get("blueprintArn")
    image_arn = image_blueprint.get("blueprintArn")
    project_arn = project.get("projectArn")
    if not all((document_arn, image_arn, project_arn)):
        return None
    return {
        "BDA_PROJECT_ARN": project_arn,
        "BDA_DOCUMENT_BLUEPRINT_ARN": document_arn,
        "BDA_IMAGE_BLUEPRINT_ARN": image_arn,
    }


def ensure_bda(profile: str, region: str) -> dict[str, str]:
    client = bda_client(profile, region)
    document_blueprint_arn = ensure_blueprint(
        client,
        name=DOCUMENT_BLUEPRINT_NAME,
        blueprint_type="DOCUMENT",
        schema_file="identity-document-document-blueprint.schema.json",
    )
    image_blueprint_arn = ensure_blueprint(
        client,
        name=IMAGE_BLUEPRINT_NAME,
        blueprint_type="IMAGE",
        schema_file="identity-document-image-blueprint.schema.json",
    )
    project_arn = ensure_project(client)
    client.update_data_automation_project(
        projectArn=project_arn,
        projectStage="LIVE",
        standardOutputConfiguration=STANDARD_OUTPUT_CONFIGURATION,
        customOutputConfiguration={
            "blueprints": [
                {"blueprintArn": document_blueprint_arn, "blueprintStage": "LIVE"},
                {"blueprintArn": image_blueprint_arn, "blueprintStage": "LIVE"},
            ]
        },
    )
    return {
        "BDA_PROJECT_ARN": project_arn,
        "BDA_DOCUMENT_BLUEPRINT_ARN": document_blueprint_arn,
        "BDA_IMAGE_BLUEPRINT_ARN": image_blueprint_arn,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Cria ou atualiza os recursos BDA da PoC.")
    parser.add_argument("--profile", default="default")
    parser.add_argument("--region", default="us-east-1")
    parser.add_argument("--output-file", type=Path, help="Arquivo local ignorado pelo Git para os ARNs gerados.")
    args = parser.parse_args()

    output = ensure_bda(args.profile, args.region)
    if args.output_file:
        args.output_file.write_text(f"{json.dumps(output, indent=2)}\n", encoding="utf-8")
    print(json.dumps(output, indent=2))


if __name__ == "__main__":
    main()
