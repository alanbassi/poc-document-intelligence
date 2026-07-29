# Spec 005 — Anexo do arquivo

## Fluxo técnico

1. A tela solicita uma URL temporária de upload.
2. O navegador envia o arquivo diretamente ao S3.
3. A tela confirma o envio e a API inicia o BDA.

## Regras mínimas

- Aceitar `application/pdf`, `image/png` e `image/jpeg` dentro do tamanho configurado.
- PDF pode ter até duas páginas; PNG e JPG/JPEG representam uma única imagem.
- Usar identificador aleatório na chave S3, sem CPF ou nome no caminho.
- A URL de upload expira em poucos minutos.
- O S3 usa SSE-KMS em repouso e remove o arquivo e a saída após 7 dias.
- A PoC não verifica se o documento é autêntico ou válido.
- A tela só habilita o anexo após o testador declarar que o arquivo pertence ao conjunto autorizado de testes. Essa declaração não substitui a autorização formal externa exigida para documentos reais.

Os formatos estão entre os aceitos pelo [BDA](https://docs.aws.amazon.com/bedrock/latest/userguide/bda-limits.html).
