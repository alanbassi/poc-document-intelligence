export type DocumentType = 'RG' | 'CIN' | 'CPF' | 'CNH' | 'PASSPORT' | 'UNKNOWN';

export type ExtractedDocument = {
  documentType: DocumentType;
  fullName: string | null;
  cpf: string | null;
  rg: string | null;
  cnh: string | null;
  passportNumber: string | null;
  birthDate: string | null;
  issuingAuthority: string | null;
  state: string | null;
};
