# Spec 015 — Pré-processamento de documentos escaneados

## Objetivo

Melhorar a extração de RG, CIN, CPF, CNH e passaporte que chegam como PDF escaneado, preparando uma imagem limpa do documento antes de chamar o Amazon Bedrock Data Automation (BDA).

O objetivo é tratar arquivos cuja página possui muito espaço em branco, documento pequeno, leve inclinação ou contraste insuficiente. A PoC continua recebendo o mesmo arquivo e devolvendo o mesmo JSON público.

## Evidência que motivou esta spec

Em teste controlado com um RG escaneado de uma página, o PDF original retornou campos vazios no BDA. Depois de renderizar a página, recortar o cartão, corrigir levemente a inclinação e enviar PNG ao Blueprint `IMAGE`, o BDA identificou `RG` e preencheu os campos principais. Nenhum dado pessoal, arquivo ou valor desse teste faz parte do repositório.

## Responsabilidade

A **Lambda do backend** é responsável por decidir e executar o fluxo. O frontend permanece simples: anexa PDF, PNG ou JPG/JPEG e apresenta o JSON.

Essa decisão não fica no frontend porque a API também pode ser chamada diretamente; a regra deve ser única, auditável e igual para todos os clientes.

## Fluxo proposto

```text
Arquivo no S3
  ↓
Lambda recebe a confirmação de upload
  ↓
É PNG ou JPG/JPEG?
  ├─ Sim → envia a imagem ao Blueprint IMAGE
  └─ Não, é PDF
       ↓
   Extrai texto nativo da página
       ├─ Texto suficiente → envia o PDF ao Blueprint DOCUMENT
       └─ Sem texto ou texto insuficiente
            ↓
         Renderiza cada página como imagem (300 DPI)
            ↓
         Corrige rotação e recorta margens vazias/documento
            ↓
         Ajusta contraste de forma moderada, sem alterar conteúdo
            ↓
         Envia imagem ao Blueprint IMAGE
            ↓
         Normaliza, valida CPF e devolve o JSON atual
```

## Regras de decisão

- PNG e JPG/JPEG seguem diretamente ao Blueprint `IMAGE`; não há tentativa de extração de texto nativo.
- Para PDF, a Lambda mede o texto extraível após normalizar espaços. O valor inicial de referência é **80 caracteres alfanuméricos** por página; abaixo disso, a página é considerada escaneada. Esse limite deve ser calibrado com a massa de avaliação antes de virar configuração definitiva.
- PDF com texto suficiente em **todas** as páginas permanece no fluxo `DOCUMENT`, evitando renderização desnecessária. Se qualquer página estiver abaixo do limite, todas as páginas do PDF seguem o fluxo de imagem para manter uma única estratégia de extração e não perder dados do verso.
- PDF escaneado de até cinco páginas gera uma imagem por página. Cada imagem é processada pelo Blueprint `IMAGE`; os campos são combinados apenas quando não houver conflito. Em caso de valores incompatíveis, a resposta não inventa um valor e o documento segue para revisão.
- A renderização inicia em 300 DPI. A imagem final deve preservar texto legível e respeitar o limite de tamanho já definido pela API.
- Em PDF escaneado de até cinco páginas, a Lambda renderiza, recorta, ajusta e grava uma página por vez. Ela não mantém múltiplos canvases de alta resolução em paralelo; isso limita o pico de memória dentro dos 1.024 MB configurados.
- O recorte remove apenas bordas/margens vazias. Se o detector não encontrar o cartão com segurança, a Lambda usa a página inteira renderizada em vez de cortar conteúdo.
- A correção de inclinação e contraste é conservadora: não pode apagar, reconstruir, preencher ou modificar campos do documento.

## Implementação técnica

- A Lambda baixa o objeto original do S3 somente após o upload ser confirmado.
- A extração de texto e a renderização usam `pdfjs-dist` dentro da Lambda. O módulo e o worker do PDF.js são incluídos separadamente no ZIP, preservando sua execução em ESM; o canvas necessário à renderização é fornecido por `@napi-rs/canvas`, com o binário `linux-x64-gnu` para compatibilidade com Amazon Linux. Cada página é carregada, analisada, renderizada e liberada sequencialmente antes da próxima.
- O recorte remove margens vazias por análise de pixels; a inclinação é estimada pela projeção das linhas escuras e o contraste é ajustado moderadamente. A matriz de pixels é lida uma vez e reutilizada na busca do ângulo, evitando cópias grandes por tentativa. Todas as transformações acontecem na memória da Lambda.
- O build da Lambda limpa o diretório de distribuição e inclui somente o handler e as dependências nativas necessárias; nenhum arquivo de upload faz parte do artefato.
- A imagem normalizada é salva temporariamente no mesmo bucket, em prefixo próprio, por exemplo `normalized/{documentId}/page-1.png`, criptografada com a chave KMS já existente.
- A Lambda envia essa imagem ao BDA com o Blueprint `IMAGE`. O arquivo original continua preservado no prefixo de upload para rastreabilidade durante a retenção da PoC.
- Não há novo endpoint, novo componente AWS ou mudança no contrato OpenAPI público.
- A Lambda recebe 60 segundos e 1.024 MB de memória para renderizar até cinco páginas antes de iniciar o BDA. Esses valores devem ser revistos após a medição da massa sintética.

## Custo e limites

- Arquivo de imagem ou PDF textual: uma chamada BDA conforme o fluxo atual.
- PDF escaneado com uma página: uma chamada BDA para a imagem normalizada.
- PDF escaneado com duas a cinco páginas: até cinco chamadas BDA, uma por página. Isso acompanha a quantidade de páginas processadas; não há uma chamada extra ao BDA somente como tentativa.
- Não haverá retry automático para o mesmo arquivo. Resultado incompleto deve ser devolvido como tal e encaminhado à revisão manual quando aplicável.

## Segurança, LGPD e retenção

- Original e imagem normalizada contêm dados pessoais; ambos permanecem criptografados no S3 com KMS.
- O lifecycle do bucket deve remover também o prefixo `normalized/` após sete dias, alinhado a `uploads/` e `bda-output/`.
- Logs não podem registrar imagens, texto OCR, CPF, nome, URL pré-assinada ou valores extraídos.
- Testes automatizados usam somente massa sintética. Documento real pode ser usado apenas sob autorização formal e fora do Git.

## Critérios de aceite

- Um PDF escaneado sem texto nativo é renderizado e enviado ao fluxo `IMAGE` sem mudança na experiência do frontend.
- Um PDF escaneado de até cinco páginas é preparado sem exceder a memória configurada da Lambda.
- Um PDF com texto nativo suficiente continua no fluxo `DOCUMENT`.
- O processamento de PNG/JPEG não sofre regressão.
- O JSON público e os endpoints existentes permanecem inalterados.
- Em documentos sintéticos com margens grandes e leve inclinação, a taxa de preenchimento dos campos esperados melhora em relação ao envio direto do PDF.
- Falha de renderização ou preparação não envia arquivo parcialmente processado ao BDA, não expõe dados nos logs e retorna falha técnica segura.
- Objetos em `normalized/` são criptografados e removidos pelo lifecycle em até sete dias.
