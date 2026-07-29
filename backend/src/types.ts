export const documentTypes = ['RG', 'CIN', 'CPF', 'CNH', 'PASSPORT', 'UNKNOWN'] as const;

export type DocumentType = (typeof documentTypes)[number];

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

export type DocumentStatus = 'UPLOAD_PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export type DocumentRecord = {
  documentId: string;
  status: DocumentStatus;
  sourceKey: string;
  contentType: string;
  fileName: string;
  fileSize: number;
  invocationArn?: string;
  result?: ExtractedDocument;
  errorCode?: string;
  expiresAt: number;
};

export type PublicDocumentResponse = {
  documentId: string;
  status: DocumentStatus;
  result?: ExtractedDocument;
  error?: string;
};
