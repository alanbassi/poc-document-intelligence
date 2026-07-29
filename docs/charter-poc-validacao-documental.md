# Charter — PoC de leitura de documentos

## Objetivo

Validar se o Amazon Bedrock Data Automation (BDA) consegue ler arquivos de RG, CIN, CPF, CNH e passaporte em PDF, PNG ou JPG/JPEG e devolver um JSON utilizável.

## Experiência da PoC

```text
Anexar arquivo → aguardar processamento → visualizar JSON extraído
```

## Incluído

- Uma tela simples hospedada para anexar um PDF de uma ou duas páginas, ou uma imagem PNG/JPG/JPEG.
- Uma API Node.js/TypeScript que inicia o BDA e devolve o resultado.
- S3 temporário para o PDF e a saída do BDA.
- CloudFront para entregar a SPA a partir do S3 privado.
- Uma chave KMS gerenciada pela empresa para criptografar os arquivos sensíveis no S3.
- DynamoDB on-demand para manter status, identificador do job e JSON final por até 7 dias.
- Campos extraídos em JSON; campo não encontrado deve ser `null`.

## Fora do escopo

- Validação de autenticidade, antifraude, biometria, aceite ou rejeição de documento.
- Score de confiança, evidência visual, revisão manual, dashboard e métricas avançadas.
- Step Functions, filas, WAF, métricas avançadas e KMS adicional.

## Limites

- A PoC aceita PDF de até duas páginas ou uma imagem PNG/JPG/JPEG.
- Documentos reais só podem ser usados após autorização de privacidade, jurídico e segurança. Essa autorização é externa à tela.
- A saída é uma leitura automatizada; não prova que um documento ou dado é verdadeiro.
