import { readFile } from 'node:fs/promises';
import { deepStrictEqual } from 'node:assert';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

type ExpectedScalar = string | null;
type ExpectedDocument = Record<string, ExpectedScalar | Record<string, ExpectedScalar>>;
type Fixture = {
  id: string;
  fileName: string;
  contentType: string;
  expected: ExpectedDocument | null;
  expectedApiStatus: 'COMPLETED' | 'REJECTED';
  runInAwsSmoke: boolean;
};
type Manifest = { fixtures: Fixture[] };

const generatedDirectory = fileURLToPath(new URL('../../test-data/generated/', import.meta.url));
const apiUrl = process.env.POC_E2E_API_URL?.replace(/\/$/, '');
const accessKey = process.env.POC_E2E_ACCESS_KEY?.trim();

if (process.env.POC_E2E_AWS !== 'true') {
  throw new Error('Set POC_E2E_AWS=true to run tests that call AWS and generate BDA cost.');
}
if (!apiUrl) throw new Error('POC_E2E_API_URL is required.');

function headers(json = true) {
  return {
    ...(json ? { 'content-type': 'application/json' } : {}),
    ...(accessKey ? { 'x-poc-access-key': accessKey } : {}),
  };
}

async function request<T>(path: string, init?: RequestInit) {
  const response = await fetch(`${apiUrl}${path}`, { ...init, headers: { ...headers(), ...init?.headers } });
  if (!response.ok) throw new Error(`${path} returned ${response.status}: ${await response.text()}`);
  return response.json() as Promise<T>;
}

async function pause(milliseconds: number) {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}

const manifest = JSON.parse(await readFile(join(generatedDirectory, 'fixture-manifest.json'), 'utf8')) as Manifest;
const requestedFixtureIds = process.env.POC_E2E_FIXTURES?.split(',').map((id) => id.trim()).filter(Boolean);
const fixtures = requestedFixtureIds?.length
  ? manifest.fixtures.filter((fixture) => requestedFixtureIds.includes(fixture.id))
  : manifest.fixtures.filter((fixture) => fixture.runInAwsSmoke || fixture.expectedApiStatus === 'REJECTED');
if (!fixtures.length) throw new Error('No AWS smoke fixtures found. Run npm run generate:test-data first.');

for (const fixture of fixtures) {
  const file = await readFile(join(generatedDirectory, fixture.fileName));
  const upload = await request<{ documentId: string; uploadUrl: string; uploadHeaders: Record<string, string> }>('/v1/documents', {
    method: 'POST',
    body: JSON.stringify({ fileName: fixture.fileName, contentType: fixture.contentType, fileSize: file.length }),
  });
  const uploaded = await fetch(upload.uploadUrl, { method: 'PUT', headers: upload.uploadHeaders, body: file });
  if (!uploaded.ok) throw new Error(`${fixture.id}: upload failed with ${uploaded.status}`);

  const complete = await fetch(`${apiUrl}/v1/documents/${upload.documentId}/complete`, { method: 'POST', headers: headers(), body: '{}' });
  if (fixture.expectedApiStatus === 'REJECTED') {
    if (complete.ok) throw new Error(`${fixture.id}: expected rejection, but the API accepted the file.`);
    console.log(`PASS ${fixture.id} rejected as expected`);
    continue;
  }
  if (!complete.ok) throw new Error(`${fixture.id}: complete returned ${complete.status}: ${await complete.text()}`);
  let result: ExpectedDocument | undefined;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    await pause(2000);
    const document = await request<{ status: string; result?: ExpectedDocument }>(`/v1/documents/${upload.documentId}`);
    if (document.status === 'COMPLETED') {
      result = document.result;
      break;
    }
    if (document.status === 'FAILED') throw new Error(`${fixture.id}: BDA processing failed.`);
  }
  if (!result) throw new Error(`${fixture.id}: timed out waiting for BDA.`);
  for (const [field, expected] of Object.entries(fixture.expected!)) {
    try {
      deepStrictEqual(result[field], expected);
    } catch {
      throw new Error(`${fixture.id}: expected ${field} to match the synthetic manifest.`);
    }
  }
  console.log(`PASS ${fixture.id}`);
}
