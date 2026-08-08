# Spec 009 — Tela de teste em React

## Objetivo

Oferecer uma tela React simples para anexar um PDF, PNG ou JPG/JPEG e visualizar o JSON extraído, sem Postman ou console AWS.

A SPA é entregue pelo CloudFront a partir do prefixo privado `web/` no S3. O CloudFront serve somente os arquivos estáticos; o navegador continua chamando a API e enviando o arquivo ao S3 pela URL temporária.

## Implementação inicial

- React + TypeScript + Vite.
- CSS próprio, sem biblioteca de componentes, design system ou gerenciamento global de estado.
- Um único componente de tela e um pequeno adaptador de serviço para a API.
- Alternância visual entre tema claro e escuro, salva como preferência local do navegador.
- Campo de chave de acesso da PoC. Uma chave nova fica em memória e só é salva localmente após uma extração concluída com sucesso; quando a API estiver conectada, ela é enviada no header `X-POC-Access-Key`.
- Antes de anexar, o testador deve confirmar que o arquivo pertence ao conjunto autorizado de testes, sintético ou formalmente aprovado para a PoC.
- O adaptador chama a API quando `VITE_API_URL` estiver configurada: cria o upload, envia o arquivo à URL pré-assinada, confirma o envio e consulta o status até receber o JSON.
- Sem `VITE_API_URL`, a tela mantém o modo de demonstração identificado, sem enviar arquivos à AWS.

```text
src/
  App.tsx             # tela e estados visuais
  styles.css          # estilo da tela
  document-api.ts     # mock agora; chamadas HTTP depois
  types.ts            # contrato mínimo do JSON
```

## Experiência

```text
1. Anexar arquivo
2. Processando...
3. JSON extraído
```

- Aceitar RG, CIN, CPF, CNH, passaporte, certidão de casamento, título de eleitor, alistamento militar, comprovante de residência, CRM, Cartão do Cidadão e CTPS em PDF de até cinco páginas, PNG ou JPG/JPEG. Falhas no fluxo de envio, processamento ou consulta exibem sempre a mensagem genérica `Não foi possível processar o documento. Tente novamente.`, sem expor detalhes internos da API ou AWS.
- Depois da seleção e antes do envio, exibir uma miniatura local: a imagem selecionada ou a primeira página visível do PDF no visualizador nativo do navegador.
- Enquanto o BDA processa, mostrar apenas uma mensagem de andamento.
- Ao terminar, mostrar um painel de JSON compacto com botão para copiar. A tela e a cópia removem recursivamente campos com valor `null`, mas a resposta original da API e seu contrato não são alterados.
- Em falha técnica, mostrar mensagem simples e permitir novo anexo.
- Exibir um favicon próprio da PoC na aba do navegador.

## Privacidade da prévia

- A prévia usa uma URL temporária criada pelo navegador e é descartada quando o arquivo é trocado, removido ou a tela é fechada.
- Ela não envia o arquivo antecipadamente, não salva o conteúdo em `localStorage` e não registra dados do documento.

## Fora do escopo

Renderização avançada de PDF, cartões de campos, score de confiança, evidências, validações exibidas, revisão manual, decisões de negócio e histórico.

O navegador pode salvar a preferência de tema, a confirmação da declaração de uso autorizado e a última API key que obteve uma extração bem-sucedida. Não pode salvar PDF, JSON ou dados extraídos.

A confirmação mostrada na tela é uma declaração do testador e não substitui a avaliação formal de jurídico, privacidade e segurança antes do uso de documentos reais, nem o registro dessa autorização no backend quando a API estiver conectada.
