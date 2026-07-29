# ADR 001 — Uso do Bedrock Data Automation

## Decisão

Usar o BDA para ler PDFs e imagens PNG/JPG/JPEG de documentos de identidade e gerar a base do JSON. A Lambda não executará OCR próprio nem treinamento de modelo na PoC.

## Consequência

A qualidade da PoC depende da capacidade do BDA e do Blueprint enxuto; o custo é cobrado por página.
