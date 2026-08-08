# Roteiro de execução da PoC

## Objetivo

Comprovar a leitura dos documentos suportados pela PoC — RG, CIN, CPF, CNH, passaporte, certidões de casamento e de união estável, título de eleitor, alistamento militar, comprovante de residência, CRM, Cartão do Cidadão e CTPS — e a devolução de JSON padronizado em PDF, PNG ou JPG/JPEG.

## Componentes mínimos

```text
SPA simples (CloudFront) → API Gateway + Lambda → S3 + KMS + DynamoDB → Bedrock Data Automation
```

- A SPA anexa o arquivo e mostra o JSON.
- O CloudFront entrega os arquivos estáticos da SPA a partir do S3 privado.
- A API gera uma URL temporária para upload, inicia o BDA e consulta seu andamento.
- O S3 guarda temporariamente o arquivo e a saída do BDA, criptografados por uma chave KMS própria.
- O DynamoDB mantém o status, o identificador do job e o JSON final por até 7 dias.
- Não há Step Functions, filas ou processamento OCR local.

## Entregas

1. Criar bucket S3, API Gateway, Lambda e permissões mínimas com Terraform.
2. Criar um projeto BDA com uma configuração lógica de documentos da PoC, aplicada em dois Blueprints físicos: PDF e imagem.
3. Criar a tela com três estados: **anexar**, **processando** e **JSON extraído**.
4. Testar PDFs de até cinco páginas e imagens PNG/JPG/JPEG com documentos sintéticos ou formalmente autorizados.

## Critério de sucesso

Para cada arquivo aceito, a tela devolve JSON válido. Campos que o BDA não conseguir ler ficam como `null`; a PoC não inventa valores nem declara o documento válido.
