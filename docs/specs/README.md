# Ordem de implementação das specs

As specs estão numeradas pela sequência de dependência. A próxima só começa quando a anterior estiver entendida e validada no nível necessário para a PoC.

| Ordem | Spec | Motivo |
|---:|---|---|
| 001 | Contrato JSON | Define exatamente o que a solução deve devolver. |
| 002 | Tipos de documento | Define RG, CIN, CPF, CNH, passaporte e `UNKNOWN`. |
| 003 | Extração BDA e Blueprint | Configura a leitura para produzir os campos do contrato. |
| 004 | Infraestrutura e IAM | Cria S3, KMS, CloudFront, API Gateway, Lambda, DynamoDB e permissões. |
| 005 | Anexo do arquivo | Implementa a URL pré-assinada e as validações de PDF/imagem. |
| 006 | Processamento e espera | Define estados no DynamoDB e o polling do BDA. |
| 007 | API e Lambda | Implementa as três rotas e a microarquitetura da Lambda. |
| 008 | Ajustes do resultado | Mapeia a saída BDA para o JSON público. |
| 009 | Tela de teste | Implementa anexo, processamento e JSON extraído. |
| 010 | Teste da leitura | Valida a qualidade da extração com arquivos controlados. |
| 011 | Limites e retenção | Configura custo, logs mínimos e exclusão em 7 dias. |
| 012 | Fora da PoC atual | Reserva rastreabilidade e confiança detalhadas para depois. |
| 013 | E2E e massa sintética | Valida a tela sem custo e prepara smoke test controlado com AWS/BDA. |

## Sequência prática: front primeiro

Vamos iniciar pela **Spec 001** para fixar o formato de saída e, em seguida, pela **Spec 009** para entregar a tela React com um JSON simulado. Isso permite validar a experiência sem depender da AWS.

Depois, a sequência é: **002 e 003** (tipos e Blueprint BDA), **004** (infraestrutura), **005 a 008** (upload, processamento, API e mapeamento), e por fim **010 e 011** (teste, custo e retenção). A Spec 012 continua fora da PoC.
