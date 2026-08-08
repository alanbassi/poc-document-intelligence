# Spec 027 - Orientação segura em cartões coloridos

## Status

Implementada e publicada na AWS em 08/08/2026.

## Objetivo

Evitar que fotografias de cartões coloridos, como o Cartão do Cidadão, sejam giradas indevidamente antes do envio ao BDA, preservando campos próximos às bordas, incluindo a data de emissão.

## Escopo

- O detector de orientação passa a considerar somente pixels escuros e neutros, que representam melhor texto impresso.
- Bordas, fundos e ilustrações coloridas não devem influenciar a decisão de giro de 90 graus.
- O giro de 90 graus exige confiança mínima de 1,5; em caso de evidência fraca, a imagem permanece na orientação original para evitar perda de campos pelo recorte.
- A mesma filtragem é aplicada à estimativa de inclinação fina.
- A rotação de documentos realmente escaneados de lado permanece disponível quando as linhas de texto neutro indicarem orientação vertical.
- Não há nova chamada ao BDA, mudança de contrato JSON ou aumento de custo.

## Fluxo afetado

```text
PDF sem texto nativo → renderizar → identificar linhas escuras/neutras
→ girar somente quando houver evidência textual lateral → corrigir inclinação → BDA
```

## Critérios de aceite

- Um cartão com elementos coloridos e texto horizontal não sofre giro de 90 graus.
- A área inferior contendo uma data de emissão permanece na imagem normalizada.
- Uma imagem sintética com texto lateral continua acionando a correção de orientação.
- Testes automatizados cobrem o caso de cartão colorido e os testes existentes continuam aprovados.

## Segurança e LGPD

- A mudança acontece apenas na imagem temporária já protegida por KMS e submetida à retenção curta do S3.
- Nenhuma imagem real é adicionada ao repositório ou à massa de testes.
