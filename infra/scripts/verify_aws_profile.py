"""Valida a disponibilidade do AWS CLI e do perfil local informado."""

from __future__ import annotations

import argparse

from script_utils import aws_cli, aws_json


def main() -> None:
    parser = argparse.ArgumentParser(description="Verifica o perfil AWS sem criar recursos.")
    parser.add_argument("--profile", default="default", help="Nome do perfil já configurado no AWS CLI.")
    parser.add_argument("--region", default="us-east-1", help="Região AWS a ser usada na PoC.")
    args = parser.parse_args()

    identity = aws_json(["sts", "get-caller-identity"], profile=args.profile, region=args.region)
    print(f"AWS CLI: {aws_cli()}")
    print(f"Perfil: {args.profile}")
    print(f"Conta: {identity['Account']}")
    print(f"Região: {args.region}")


if __name__ == "__main__":
    main()
