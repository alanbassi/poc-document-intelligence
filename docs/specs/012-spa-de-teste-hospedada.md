# Spec 012 — Tela de teste

## Objetivo

Oferecer uma tela simples para anexar um PDF, PNG ou JPG/JPEG e visualizar o JSON extraído, sem Postman ou console AWS.

A SPA é entregue pelo CloudFront a partir do prefixo privado `web/` no S3. O CloudFront serve somente os arquivos estáticos; o navegador continua chamando a API e enviando o arquivo ao S3 pela URL temporária.

## Experiência

```text
1. Anexar arquivo
2. Processando...
3. JSON extraído
```

- Aceitar RG, CIN, CPF, CNH e passaporte em PDF de até duas páginas, PNG ou JPG/JPEG.
- Enquanto o BDA processa, mostrar apenas uma mensagem de andamento.
- Ao terminar, mostrar um painel de JSON com botão para copiar.
- Em falha técnica, mostrar mensagem simples e permitir novo anexo.

## Fora do escopo

Prévia de PDF, cartões de campos, score de confiança, evidências, validações exibidas, revisão manual, decisões de negócio e histórico.
