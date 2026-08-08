# Spec 019 - RG com frente e verso

## Status

Implementada e publicada na AWS.

## Objetivo

Evitar que um RG brasileiro fotografado em frente e verso perca o campo `rg` quando a frente contém outro número auxiliar e o número correto está no verso.

## Escopo

- Refinar os Blueprints `DOCUMENT` e `IMAGE` para extrair `rg` somente quando o valor estiver associado a um rótulo explícito, como `REGISTRO GERAL`, `RG` ou equivalente.
- Ignorar números de série, códigos auxiliares ou outros números sem rótulo de RG, mesmo que estejam na frente de uma carteira de identidade.
- Manter o processamento de cada página e a regra conservadora de merge: valores conflitantes não são escolhidos silenciosamente.
- Adicionar massa sintética de PDF com duas páginas: frente com número auxiliar e verso com `REGISTRO GERAL`.

## Contrato e fluxo

O contrato público não muda. Para um RG identificado:

```json
{
  "documentType": "RG",
  "rg": "somente dígitos ou null"
}
```

1. Um PDF escaneado de duas páginas é renderizado em duas imagens.
2. O BDA lê cada imagem com o Blueprint `IMAGE`.
3. Somente o valor que possuir contexto explícito de RG preenche o campo `rg` de cada página.
4. O backend mantém o valor quando houver uma única leitura válida; em conflito real, devolve `null`.

Além da saída customizada, a Lambda consulta a saída padrão de OCR do mesmo job BDA. Para documentos classificados como RG, ela só aceita um candidato quando o texto OCR o associa a `REGISTRO GERAL`, `RG` ou rótulo equivalente. A regra aceita tanto o formato `REGISTRO GERAL → número` quanto `REGISTRO → número → GERAL`, observado em RGs antigos. Essa verificação não cria nova chamada ao BDA.

## Critérios de aceite

- Um número auxiliar sem rótulo de RG não preenche `rg`.
- Um número ao lado de `REGISTRO GERAL` preenche `rg`, com máscara removida.
- Se a saída customizada trouxer candidatos diferentes entre frente e verso, o candidato sem contexto de `REGISTRO GERAL` ou `RG` é removido antes do merge.
- O PDF sintético de frente e verso retorna o RG do verso após a consolidação das páginas.
- RG de uma página e os demais tipos de documento permanecem sem regressão nos testes.

## Segurança e LGPD

- A massa de teste é integralmente sintética e marcada como não válida.
- PDFs reais podem ser usados apenas para diagnóstico autorizado, sem inclusão em Git, logs ou testes automatizados.
