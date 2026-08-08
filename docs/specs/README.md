# Ordem de implementação das specs

As specs estão numeradas pela sequência de dependência. A próxima só começa quando a anterior estiver entendida e validada no nível necessário para a PoC.

| Ordem | Spec | Motivo |
|---:|---|---|
| 001 | Contrato JSON | Define exatamente o que a solução deve devolver. |
| 002 | Tipos de documento | Define todos os tipos atualmente suportados e `DESCONHECIDO`. |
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
| 014 | Conteinerização e OpenAPI | Permite executar a SPA e consultar o contrato localmente. |
| 015 | Pré-processamento de escaneados | Prepara PDFs escaneados na Lambda antes da extração no BDA. |
| 016 | Certidão de casamento | Define a extração de dados próprios de certidão de casamento, já publicada na AWS. |
| 017 | Novos tipos documentais | Define título de eleitor, alistamento militar, comprovante de residência e CRM, já publicados na AWS. |
| 018 | Cartão do Cidadão | Define a classificação e a extração de número, emissão e emissor do Cartão do Cidadão; publicada na AWS. |
| 019 | RG com frente e verso | Evita que número auxiliar da frente conflite com o RG explícito no verso; publicada na AWS. |
| 020 | CTPS física e digital | Define CTPS e o objeto `workCard`, sem vínculos trabalhistas; publicada na AWS. |
| 021 | Comprovante de residência | Prioriza a extração do endereço de faturas e comprovantes; publicada na AWS. |
| 022 | Certidão de união estável | Reutiliza o objeto `marriage` para dados cartoriais e das duas partes; publicada na AWS. |
| 023 | Compressão adaptativa para BDA | Reduz apenas imagens escaneadas que excedem 5 MB antes do envio ao BDA; publicada na AWS. |
| 024 | Normalização de orientação para RG escaneado | Corrige páginas laterais antes do BDA sem criar uma segunda chamada por página; publicada na AWS. |
| 025 | Proteção CTPS em CNIS/PIS | Evita classificar extratos de PIS/CNIS como CTPS; publicada na AWS. |
| 026 | Extrato CNIS/PIS | Extrai NIT/PIS, administrador e data de cadastramento, quando visíveis; publicada na AWS. |
| 027 | Orientação segura em Cartão do Cidadão | Evita rotação indevida de documentos coloridos e preserva a data de emissão; publicada na AWS. |
| 028 | Data e competência em comprovantes | Prioriza o mês de referência e somente expõe vencimento quando houver evidência explícita e confiável; publicada na AWS. |

## Sequência prática: front primeiro

Vamos iniciar pela **Spec 001** para fixar o formato de saída e, em seguida, pela **Spec 009** para entregar a tela React com um JSON simulado. Isso permite validar a experiência sem depender da AWS.

Depois, a sequência é: **002 e 003** (tipos e Blueprint BDA), **004** (infraestrutura), **005 a 008** (upload, processamento, API e mapeamento), **010, 011 e 013** (massa, custo, retenção e testes), **015** (pré-processamento de escaneados), **016** (certidão de casamento), **017** (novos tipos documentais), **018** (Cartão do Cidadão), **020** (CTPS), **021** (residência), **022** (união estável), **023** (compressão adaptativa), **024** (orientação), **025 e 026** (PIS/CNIS), **027** (cartão colorido) e **028** (datas de comprovantes). A Spec 012 continua fora da PoC.
