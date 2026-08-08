# Spec 010 — Teste da leitura

O teste pode usar documentos sintéticos ou documentos reais formalmente autorizados.

Para cada arquivo, o avaliador compara visualmente o PDF ou imagem e o JSON devolvido. O foco é observar se os campos esperados foram lidos; não é necessário criar medição automática, score ou dashboard nesta primeira etapa.

O conjunto mínimo de casos e a forma de registro manual estão em [Roteiro de teste da extração](../roteiro-teste-extracao.md).

Após a implementação da [Spec 016](016-certidao-de-casamento.md), o conjunto mínimo deve incluir certidão de casamento sintética textual e escaneada. A avaliação deve verificar separadamente os dois nomes, a data e os dados de registro, sem usar documento real na massa versionada.

Após a implementação da [Spec 017](017-novos-tipos-documentais.md), a massa deve acrescentar ao menos um caso sintético por novo tipo, medindo separadamente o número eleitoral, o número de alistamento, cada parte do endereço e o número/UF de CRM.

Após a implementação da [Spec 018](018-cartao-do-cidadao.md), a massa inclui Cartão do Cidadão sintético. A avaliação mede classificação, número principal, data de emissão e emissor, além de confirmar que código auxiliar não preenche `rg`.
