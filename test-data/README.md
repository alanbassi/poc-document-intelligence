# Massa de teste sintética

Os arquivos em `generated/` são criados pelo script `backend/scripts/generate-test-data.ts` e não entram no Git.

```powershell
Set-Location backend
npm run generate:test-data
```

O gerador usa apenas dados fictícios e insere a marca visual `DOCUMENTO FICTÍCIO — NÃO VÁLIDO` em todos os arquivos. O manifesto criado junto aos arquivos informa o JSON esperado e quais cenários podem rodar no smoke test real da AWS.
