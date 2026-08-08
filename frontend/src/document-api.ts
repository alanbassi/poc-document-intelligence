import type { ExtractedDocument } from './types';

type UploadResponse = {
  documentId: string;
  uploadUrl: string;
  uploadHeaders: Record<string, string>;
};

type DocumentResponse = {
  documentId: string;
  status: 'UPLOAD_PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  result?: ExtractedDocument;
  error?: string;
};

const apiUrl = import.meta.env.VITE_API_URL?.replace(/\/$/, '');
export const isDemonstrationMode = !apiUrl;

function contentTypeFor(file: File) {
  if (file.type === 'application/pdf' || file.type === 'image/png' || file.type === 'image/jpeg') return file.type;
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf')) return 'application/pdf';
  if (name.endsWith('.png')) return 'image/png';
  return 'image/jpeg';
}

const demonstrationResult: ExtractedDocument = {
  documentType: 'RG',
  fullName: 'NOME DE EXEMPLO',
  cpf: '12345678909',
  rg: '123456789',
  cnh: null,
  passportNumber: null,
  birthDate: '1990-05-20',
  issuingAuthority: 'SSP',
  state: 'SP',
  marriage: null,
  voter: null,
  military: null,
  residence: null,
  crm: null,
  citizenCard: null,
  workCard: null,
};

async function pause(milliseconds: number) {
  await new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

async function request<T>(path: string, accessKey: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(accessKey.trim() ? { 'x-poc-access-key': accessKey.trim() } : {}),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { message?: string } | null;
    throw new Error(body?.message ?? 'A API não pôde concluir a solicitação.');
  }
  return response.json() as Promise<T>;
}

async function waitForResult(documentId: string, accessKey: string): Promise<ExtractedDocument> {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    await pause(2000);
    const document = await request<DocumentResponse>(`/v1/documents/${documentId}`, accessKey);
    if (document.status === 'COMPLETED' && document.result) return document.result;
    if (document.status === 'FAILED') throw new Error(document.error ?? 'O processamento do BDA falhou.');
  }
  throw new Error('O processamento está demorando mais do que o esperado. Consulte novamente em instantes.');
}

export async function extractDocument(file: File, accessKey: string): Promise<ExtractedDocument> {
  if (isDemonstrationMode) {
    await pause(1400);
    return demonstrationResult;
  }

  const contentType = contentTypeFor(file);
  const upload = await request<UploadResponse>('/v1/documents', accessKey, {
    method: 'POST',
    body: JSON.stringify({ fileName: file.name, contentType, fileSize: file.size }),
  });
  const put = await fetch(upload.uploadUrl, { method: 'PUT', headers: upload.uploadHeaders, body: file });
  if (!put.ok) throw new Error('Não foi possível enviar o arquivo para armazenamento temporário.');

  await request<DocumentResponse>(`/v1/documents/${upload.documentId}/complete`, accessKey, { method: 'POST', body: '{}' });
  return waitForResult(upload.documentId, accessKey);
}
