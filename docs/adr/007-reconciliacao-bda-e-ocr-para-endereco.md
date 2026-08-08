# ADR 007 — Reconciliação entre BDA e OCR para endereço

## Status

Aceito em 08/08/2026.

## Contexto

Comprovantes de residência podem conter erros de leitura, principalmente em palavras do endereço. Um exemplo observado foi `VII A INDIANA` no lugar de `VILA INDIANA`.

A PoC possui duas fontes possíveis: o resultado estruturado do BDA e o texto OCR padrão disponível no resultado do processamento. Essas fontes podem divergir ou repetir o mesmo erro.

## Decisão

- O resultado estruturado do BDA é a fonte principal dos campos de endereço.
- O OCR padrão só substitui um valor do BDA quando há falha objetiva no valor do BDA, como dígitos em campo textual ou palavra visualmente quebrada, e o OCR apresenta uma versão mais consistente.
- Em uma divergência comum, sem evidência objetiva de falha, o valor do BDA é mantido. A PoC não retorna `null` por empate.
- Quando as duas fontes repetem um mesmo erro conhecido, a Lambda pode aplicar uma correção determinística, restrita e testada. No momento, a regra `VII A`/`V11 A` → `VILA` é aplicada somente a texto de endereço.
- A Lambda não deve inferir bairros, cidades ou outros dados que não estejam sustentados por uma fonte ou por uma correção determinística documentada.

## Consequências

- Evita que uma diferença isolada entre OCR e BDA elimine um campo útil do JSON.
- Mantém a extração conservadora: não há correção baseada em suposição ou modelo adicional.
- Novas correções precisam ter um caso de teste e ser registradas nesta decisão ou em uma decisão complementar.
- O campo de confiança futuro poderá usar a origem e as correções aplicadas como sinais para revisão manual.
