# Spec 023 - Compressão adaptativa para BDA

## Validação concluída

Em 08/08/2026, uma certidão escaneada que antes era rejeitada pelo BDA por tamanho foi concluída com sucesso após a compressão adaptativa. A validação registrou somente status e presença de campos, sem dados pessoais.

## Objetivo

Evitar rejeição de páginas escaneadas que geram imagens maiores que o limite do BDA, sem alterar arquivos que já estão dentro do limite.

## Fluxo

1. Renderizar e normalizar a página como hoje.
2. Medir os bytes da imagem.
3. Se estiver até 5 MB, enviar PNG original.
4. Se exceder, reduzir resolução e gerar JPEG com qualidade controlada até caber.
5. Se não couber no piso de qualidade, retornar falha clara.

## Critérios de aceite

- Imagens já aceitas não sofrem conversão nem perda de qualidade.
- Imagens grandes usam apenas a cópia temporária comprimida; o arquivo original não muda.
- O alvo de 5 MB deixa margem para o limite efetivo de processamento do BDA e evita rejeição de PNGs grandes.
- Massa sintética atual continua aprovada.

## LGPD

As cópias temporárias continuam criptografadas e sujeitas à mesma retenção curta do S3.
