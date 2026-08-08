export type DocumentType =
  | 'RG' | 'CIN' | 'CPF' | 'CNH' | 'PASSAPORTE' | 'DESCONHECIDO'
  | 'CERTIDAO_DE_CASAMENTO' | 'CERTIDAO_DE_UNIAO_ESTAVEL' | 'TITULO_DE_ELEITOR' | 'ALISTAMENTO_MILITAR'
  | 'COMPROVANTE_DE_RESIDENCIA' | 'CRM' | 'CARTAO_DO_CIDADAO' | 'CTPS';

export type MarriageDetails = {
  spouse1FullName: string | null;
  spouse2FullName: string | null;
  marriageDate: string | null;
  registryOffice: string | null;
  registrationNumber: string | null;
  book: string | null;
  sheet: string | null;
  term: string | null;
};

export type VoterDetails = { registrationNumber: string | null; zone: string | null; section: string | null; municipality: string | null; issueDate: string | null };
export type MilitaryDetails = { registrationNumber: string | null };
export type ResidenceDetails = {
  issuer: string | null;
  issueDate: string | null;
  dueDate: string | null;
  referenceMonth: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
};
export type CrmDetails = { registrationNumber: string | null; state: string | null };
export type CitizenCardDetails = { cardNumber: string | null; cardIssueNumber: string | null; issueDate: string | null; issuer: string | null };
export type WorkCardDetails = { format: 'FISICA' | 'DIGITAL' | null; number: string | null; series: string | null; state: string | null; issueDate: string | null };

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
  marriage: MarriageDetails | null;
  voter: VoterDetails | null;
  military: MilitaryDetails | null;
  residence: ResidenceDetails | null;
  crm: CrmDetails | null;
  citizenCard: CitizenCardDetails | null;
  workCard: WorkCardDetails | null;
};
