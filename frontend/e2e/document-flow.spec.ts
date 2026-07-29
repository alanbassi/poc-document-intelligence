import { expect, test, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const generatedDirectory = fileURLToPath(new URL('../../test-data/generated/', import.meta.url));
const accessKey = 'test-access-key';
const result = {
  documentType: 'RG', fullName: 'ANA EXEMPLO TESTE', cpf: '00000000000', rg: '000000000', cnh: null,
  passportNumber: null, birthDate: '1990-05-20', issuingAuthority: 'SSP', state: 'SP',
};

async function mockSuccessfulFlow(page: Page) {
  let statusRequests = 0;
  await page.route('http://api.poc.test/**', async (route) => {
    const request = route.request();
    expect(request.headers()['x-poc-access-key']).toBe(accessKey);
    if (request.method() === 'POST' && request.url().endsWith('/v1/documents')) {
      await route.fulfill({ json: {
        documentId: 'test-document-id', uploadUrl: 'https://upload.poc.test/test-document-id',
        uploadHeaders: { 'content-type': 'application/pdf' },
      } });
      return;
    }
    if (request.method() === 'POST' && request.url().endsWith('/complete')) {
      await route.fulfill({ json: { documentId: 'test-document-id', status: 'PROCESSING' } });
      return;
    }
    if (request.method() === 'GET') {
      statusRequests += 1;
      await route.fulfill({ json: statusRequests === 1
        ? { documentId: 'test-document-id', status: 'PROCESSING' }
        : { documentId: 'test-document-id', status: 'COMPLETED', result } });
      return;
    }
    await route.fulfill({ status: 404, json: { message: 'Unexpected request' } });
  });
  await page.route('https://upload.poc.test/**', async (route) => {
    expect(route.request().method()).toBe('PUT');
    await route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' } });
  });
}

test('bloqueia anexo até a declaração de uso autorizado', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type=file]').setInputFiles(join(generatedDirectory, 'rg-clean.pdf'));
  await expect(page.getByRole('alert')).toContainText('Confirme o uso autorizado');
});

test('envia arquivo, aguarda processamento e mostra JSON', async ({ page }) => {
  await mockSuccessfulFlow(page);
  await page.goto('/');
  await page.getByLabel('Chave de acesso da API').fill(accessKey);
  await page.locator('input[type=checkbox]').check();
  await page.locator('input[type=file]').setInputFiles(join(generatedDirectory, 'rg-clean.pdf'));
  await page.getByRole('button', { name: /Extrair JSON/ }).click();

  await expect(page.getByText('JSON extraído')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('pre')).toContainText('ANA EXEMPLO TESTE');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('poc-document-intelligence:access-key'))).toBe(accessKey);
});

test('apresenta falha técnica e permite nova tentativa', async ({ page }) => {
  await page.route('http://api.poc.test/**', async (route) => {
    const request = route.request();
    if (request.method() === 'POST' && request.url().endsWith('/v1/documents')) {
      await route.fulfill({ json: { documentId: 'failed-document-id', uploadUrl: 'https://upload.poc.test/fail', uploadHeaders: { 'content-type': 'application/pdf' } } });
      return;
    }
    if (request.method() === 'POST') {
      await route.fulfill({ json: { documentId: 'failed-document-id', status: 'PROCESSING' } });
      return;
    }
    await route.fulfill({ json: { documentId: 'failed-document-id', status: 'FAILED' } });
  });
  await page.route('https://upload.poc.test/**', (route) => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' } }));
  await page.goto('/');
  await page.locator('input[type=checkbox]').check();
  await page.locator('input[type=file]').setInputFiles(join(generatedDirectory, 'rg-clean.pdf'));
  await page.getByRole('button', { name: /Extrair JSON/ }).click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível processar o arquivo', { timeout: 10_000 });
  await expect(page.getByRole('button', { name: /Extrair JSON/ })).toBeVisible();
});
