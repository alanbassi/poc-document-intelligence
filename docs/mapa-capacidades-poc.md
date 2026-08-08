# Capacidades mínimas da PoC

| Capacidade | Resultado para o testador |
|---|---|
| Anexar arquivo | Envia RG, CIN, CPF, CNH, passaporte, certidão de casamento, certidão de união estável, título de eleitor, alistamento militar, comprovante de residência, CRM, Cartão do Cidadão ou CTPS em PDF de até cinco páginas, PNG ou JPG/JPEG. |
| Processar | A API solicita a leitura ao BDA. |
| Acompanhar | A tela informa que o documento está em processamento. |
| Receber JSON | A tela apresenta os valores extraídos ou `null` quando não forem encontrados. |
| Certidão de casamento | Classifica e apresenta os dados próprios da certidão no objeto `marriage`. |
| Novos documentos | Classifica título de eleitor, alistamento militar, comprovante de residência e CRM com seus campos específicos. |
| Cartão do Cidadão | Classifica o cartão emitido pela Caixa e apresenta número principal, emissão e emissor no objeto `citizenCard`. |
| CTPS | Classifica a carteira física ou digital e apresenta somente seus dados de identificação no objeto `workCard`. |
| Certidão de união estável | Apresenta os dados cartoriais e das duas partes no objeto `marriage`. |

Qualquer capacidade além dessas fica fora da primeira PoC.
