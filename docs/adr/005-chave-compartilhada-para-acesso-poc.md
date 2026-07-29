# ADR 005 — Acesso simples de teste

## Decisão

Se a PoC precisar ficar acessível pela internet, a API aceita uma chave compartilhada configurada como variável de ambiente da Lambda. Ela é apenas uma barreira mínima e não equivale a autenticação de usuários.

## Consequência

Em um ambiente restrito de testes com documentos sintéticos, essa chave pode permanecer desabilitada. Produção exige autenticação adequada.
