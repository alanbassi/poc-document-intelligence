# Spec 024 - Normalização de orientação para RG escaneado

## Status

Implementada e publicada na AWS em 08/08/2026. Um RG escaneado lateralmente foi processado com status `COMPLETED`, classificado como `RG` e com o campo `rg` preenchido. A validação não registra valores pessoais nesta spec.

## Objetivo

Melhorar a leitura do número de RG em documentos escaneados ou fotografados de lado, sem aceitar números auxiliares como RG.

## Escopo

- Antes do envio ao BDA, identificar páginas de PDF cujo conteúdo textual está na orientação lateral.
- Girar a imagem normalizada para que as linhas de texto fiquem horizontais e, então, aplicar a correção fina de inclinação, contraste e recorte já existentes.
- Manter uma única imagem por página e uma única invocação BDA por página; não aumentar custo por duplicação de chamadas.
- Manter a regra do Blueprint e do pós-processamento: `rg` só é preenchido com evidência de rótulo como `RG` ou `REGISTRO GERAL`.

## Fluxo afetado

```text
PDF escaneado → renderizar → detectar orientação lateral → girar quando necessário
→ recortar/corrigir inclinação/contraste → BDA IMAGE → validar contexto do RG → JSON
```

## Critérios de aceite

- Uma página lateral é enviada ao BDA com as linhas de texto na horizontal.
- Uma página já na orientação normal não sofre giro de 90 graus.
- O processamento continua com uma chamada BDA por página.
- Número sem rótulo de RG continua retornando `null`.
- Testes automatizados cobrem a decisão de orientação e os testes atuais continuam aprovados.

## Segurança e LGPD

- A imagem normalizada é temporária, criptografada com KMS e removida pela mesma retenção do S3.
- Nenhuma imagem ou dado de documento real é incluído na massa de teste, no Git ou nos logs.
