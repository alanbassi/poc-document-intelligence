# Spec 003 — Extração com BDA

## Objetivo

Usar um único projeto BDA com um Blueprint enxuto de documentos de identidade para extrair tipo, nome, CPF, RG, CNH, passaporte, data de nascimento, órgão emissor e UF de PDF, PNG ou JPG/JPEG.

## Regras

- O BDA recebe o arquivo no S3 e produz a saída no S3.
- A API inicia o processamento assíncrono e lê a saída ao final.
- A API apenas adapta a saída do Blueprint ao JSON público; não executa OCR próprio nem completa dados ausentes.
