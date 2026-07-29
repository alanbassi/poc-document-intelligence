import type { ExtractedDocument } from './types';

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
};

export async function extractDocument(_file: File, _accessKey: string): Promise<ExtractedDocument> {
  await new Promise((resolve) => window.setTimeout(resolve, 1400));
  return demonstrationResult;
}
