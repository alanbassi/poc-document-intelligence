# Spec 011 — Limites da PoC

- Registrar somente erros técnicos essenciais da Lambda, sem PDF, CPF ou nome completo nos logs.
- Limitar PDF a cinco páginas; PNG e JPG/JPEG contam como uma única imagem, para controlar o custo do BDA.
- Remover arquivos temporários do S3 após 7 dias.
- Expirar status e JSON final do DynamoDB após 7 dias, usando TTL.
- Acompanhar manualmente a quantidade de páginas processadas e o gasto do BDA.

Dashboards, alarmes e métricas detalhadas ficam fora da primeira PoC.
