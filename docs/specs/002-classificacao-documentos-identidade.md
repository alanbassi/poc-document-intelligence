# Spec 002 — Tipos de documento

O BDA identifica, quando possível, `RG`, `CIN`, `CPF`, `CNH` ou `PASSPORT`.

Se não conseguir identificar o tipo, a API devolve `documentType: "UNKNOWN"` e mantém os campos não encontrados como `null`. A identificação serve apenas para organizar a leitura do PDF ou imagem; não certifica o documento.
