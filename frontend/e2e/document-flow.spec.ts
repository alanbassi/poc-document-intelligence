import { expect, test, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const generatedDirectory = fileURLToPath(new URL('../../test-data/generated/', import.meta.url));
const accessKey = 'test-access-key';
const result = {
  documentType: 'RG', fullName: 'ANA EXEMPLO TESTE', cpf: '00000000000', rg: '000000000', cnh: null,
  passportNumber: null, birthDate: '1990-05-20', issuingAuthority: 'SSP', state: 'SP',
  marriage: null, voter: null, military: null, residence: null, crm: null, citizenCard: null, workCard: null,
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

test('mostra uma prévia local da imagem selecionada antes do envio', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type=checkbox]').check();
  await page.locator('input[type=file]').setInputFiles(join(generatedDirectory, 'cnh-clean.png'));

  await expect(page.getByAltText('Prévia local de cnh-clean.png')).toBeVisible();
  await expect(page.getByText('pronto para extrair')).toBeVisible();
});

test('mostra a primeira página do PDF selecionado antes do envio', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type=checkbox]').check();
  await page.locator('input[type=file]').setInputFiles(join(generatedDirectory, 'rg-clean.pdf'));

  await expect(page.getByLabel('Prévia local da primeira página do PDF')).toBeVisible();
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
  await expect(page.locator('pre')).not.toContainText('passportNumber');
  await expect(page.locator('pre')).not.toContainText('marriage');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('poc-document-intelligence:access-key'))).toBe(accessKey);
});

test('apresenta mensagem genérica e permite nova tentativa', async ({ page }) => {
  await page.route('http://api.poc.test/**', async (route) => {
    const request = route.request();
    if (request.method() === 'POST' && request.url().endsWith('/v1/documents')) {
      await route.fulfill({ json: { documentId: 'failed-document-id', uploadUrl: 'https://upload.poc.test/fail', uploadHeaders: { 'content-type': 'application/pdf' } } });
      return;
    }
    if (request.method() === 'POST') {
      await route.fulfill({ status: 400, json: { message: 'O PDF possui 6 páginas. Envie um arquivo com até 5 páginas.' } });
      return;
    }
    await route.fulfill({ json: { documentId: 'failed-document-id', status: 'FAILED' } });
  });
  await page.route('https://upload.poc.test/**', (route) => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' } }));
  await page.goto('/');
  await page.locator('input[type=checkbox]').check();
  await page.locator('input[type=file]').setInputFiles(join(generatedDirectory, 'rg-clean.pdf'));
  await page.getByRole('button', { name: /Extrair JSON/ }).click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível processar o documento. Tente novamente.', { timeout: 10_000 });
  await expect(page.getByRole('button', { name: /Extrair JSON/ })).toBeVisible();
});
