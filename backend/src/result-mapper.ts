import {
  type CitizenCardDetails,
  documentTypes,
  type CrmDetails,
  type ExtractedDocument,
  type MarriageDetails,
  type MilitaryDetails,
  type PisDetails,
  type ResidenceDetails,
  type VoterDetails,
  type WorkCardDetails,
} from './types.js';

type UnknownRecord = Record<string, unknown>;

function record(value: unknown): UnknownRecord | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as UnknownRecord : undefined;
}

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return normalized || null;
}

function fullName(value: unknown): string | null {
  const source = text(value);
  if (!source) return null;
  const withoutTrailingLabel = source.replace(/\s+(?:NOME|TITULAR|PORTADOR)$/iu, '').trim();
  return withoutTrailingLabel || null;
}

function digits(value: unknown): string | null {
  const source = text(value);
  if (!source) return null;
  const normalized = source.replace(/[^a-zA-Z0-9]/g, '');
  return normalized || null;
}

function numericDigits(value: unknown): string | null {
  const source = text(value);
  if (!source) return null;
  const normalized = source.replace(/\D/g, '');
  return normalized || null;
}

function cpf(value: unknown): string | null {
  const source = text(value);
  if (!source) return null;
  const normalized = source.replace(/\D/g, '');
  if (!/^\d{11}$/.test(normalized) || /^(\d)\1{10}$/.test(normalized)) return null;

  const digitAt = (length: number) => {
    const sum = [...normalized.slice(0, length)].reduce((total, digit, index) => total + Number(digit) * (length + 1 - index), 0);
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };

  return digitAt(9) === Number(normalized[9]) && digitAt(10) === Number(normalized[10]) ? normalized : null;
}

function date(value: unknown): string | null {
  const source = text(value);
  if (!source) return null;
  const iso = source.match(/^(\d{4})[-/](\d{2})[-/](\d{2})$/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const brazilian = source.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  return brazilian ? `${brazilian[3]}-${brazilian[2]}-${brazilian[1]}` : null;
}

function referenceMonth(value: unknown): string | null {
  const source = text(value)?.normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase();
  if (!source) return null;
  const numeric = source.match(/^(\d{2})\/(\d{4})$/)?.[0];
  if (numeric) return numeric;
  const months: Record<string, string> = {
    JANEIRO: '01', FEVEREIRO: '02', MARCO: '03', ABRIL: '04', MAIO: '05', JUNHO: '06',
    JULHO: '07', AGOSTO: '08', SETEMBRO: '09', OUTUBRO: '10', NOVEMBRO: '11', DEZEMBRO: '12',
  };
  const named = source.match(/\b(JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\s+(20\d{2})\b/u);
  return named ? `${months[named[1]]}/${named[2]}` : null;
}

function city(value: unknown): string | null {
  const source = text(value);
  if (!source) return null;
  const corrected = source
    .replaceAll('0', 'O')
    .replaceAll('1', 'I')
    .replaceAll('5', 'S')
    .replace(/(\p{L})\s+([OIS])\b/gu, '$1$2');
  return !/\d/u.test(corrected) ? corrected : null;
}

function hasBrokenOcrText(value: string) {
  return /\bI{2,}\b/u.test(value) || /(?:^|\s)[A-Z](?:\s|$)/u.test(value);
}

function normalizeResidenceText(value: string | null) {
  if (!value) return null;
  // This is a narrowly scoped OCR correction seen in Brazilian addresses:
  // the word "VILA" can be read as "VII A" when the L is split or confused
  // with I. It is intentionally applied only to address text.
  return value.replace(/\bV[I1]{2}\s*A\b/gu, 'VILA');
}

function reconcileResidenceText(bdaValue: unknown, ocrValue: string | null | undefined) {
  const bda = normalizeResidenceText(text(bdaValue));
  const ocr = normalizeResidenceText(text(ocrValue));
  if (!bda) return ocr;
  if (/\d/u.test(bda)) return ocr;
  if (ocr && hasBrokenOcrText(bda) && !hasBrokenOcrText(ocr)) return ocr;
  return bda;
}

type ResidenceFallback = Partial<ResidenceDetails> & { recipientStreet?: boolean };

function reconcileResidenceStreet(bdaValue: unknown, fallback: ResidenceFallback | undefined, bdaPostalCode: string | null) {
  const ocrStreet = normalizeResidenceText(fallback?.street ?? null);
  const fallbackPostalCode = numericDigits(fallback?.postalCode);
  if (fallback?.recipientStreet && ocrStreet && bdaPostalCode && fallbackPostalCode === bdaPostalCode) return ocrStreet;
  return reconcileResidenceText(bdaValue, ocrStreet);
}

function verifiedResidenceDueDate(fallback: ResidenceFallback | undefined) {
  // A due date is financial information. The structured model may mistake a
  // handwritten payment date for it, so only an explicit OCR `VENCIMENTO`
  // label is considered sufficient evidence for exposing this optional field.
  return date(fallback?.dueDate) ?? null;
}

const brazilianStates: Record<string, string> = {
  AC: 'AC', ACRE: 'AC', AL: 'AL', ALAGOAS: 'AL', AP: 'AP', AMAPA: 'AP', AM: 'AM', AMAZONAS: 'AM',
  BA: 'BA', BAHIA: 'BA', CE: 'CE', CEARA: 'CE', DF: 'DF', 'DISTRITO FEDERAL': 'DF', ES: 'ES', 'ESPIRITO SANTO': 'ES',
  GO: 'GO', GOIAS: 'GO', MA: 'MA', MARANHAO: 'MA', MT: 'MT', 'MATO GROSSO': 'MT', MS: 'MS', 'MATO GROSSO DO SUL': 'MS',
  MG: 'MG', 'MINAS GERAIS': 'MG', PA: 'PA', PARA: 'PA', PB: 'PB', PARAIBA: 'PB', PR: 'PR', PARANA: 'PR',
  PE: 'PE', PERNAMBUCO: 'PE', PI: 'PI', PIAUI: 'PI', RJ: 'RJ', 'RIO DE JANEIRO': 'RJ', RN: 'RN', 'RIO GRANDE DO NORTE': 'RN',
  RS: 'RS', 'RIO GRANDE DO SUL': 'RS', RO: 'RO', RONDONIA: 'RO', RR: 'RR', RORAIMA: 'RR', SC: 'SC', 'SANTA CATARINA': 'SC',
  SP: 'SP', 'SAO PAULO': 'SP', SE: 'SE', SERGIPE: 'SE', TO: 'TO', TOCANTINS: 'TO',
};

function stateAbbreviation(value: unknown): string | null {
  const source = text(value);
  if (!source) return null;
  const normalized = source.normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase();
  if (brazilianStates[normalized]) return brazilianStates[normalized];
  const suffix = normalized.match(/\b([A-Z]{2})\b$/)?.[1];
  return suffix && brazilianStates[suffix] ? brazilianStates[suffix] : null;
}

function documentType(value: unknown): ExtractedDocument['documentType'] {
  const candidate = text(value)?.toUpperCase();
  const aliases: Record<string, ExtractedDocument['documentType']> = {
    RG: 'RG',
    CIN: 'CIN',
    CPF: 'CPF',
    CNH: 'CNH',
    PASSAPORTE: 'PASSAPORTE',
    PASSPORT: 'PASSAPORTE',
    DESCONHECIDO: 'DESCONHECIDO',
    UNKNOWN: 'DESCONHECIDO',
    CERTIDAO_DE_CASAMENTO: 'CERTIDAO_DE_CASAMENTO',
    CERTIDAO_DE_UNIAO_ESTAVEL: 'CERTIDAO_DE_UNIAO_ESTAVEL',
    UNIAO_ESTAVEL: 'CERTIDAO_DE_UNIAO_ESTAVEL',
    MARRIAGE_CERTIFICATE: 'CERTIDAO_DE_CASAMENTO',
    TITULO_DE_ELEITOR: 'TITULO_DE_ELEITOR',
    VOTER_TITLE: 'TITULO_DE_ELEITOR',
    ALISTAMENTO_MILITAR: 'ALISTAMENTO_MILITAR',
    MILITARY_ENLISTMENT: 'ALISTAMENTO_MILITAR',
    COMPROVANTE_DE_RESIDENCIA: 'COMPROVANTE_DE_RESIDENCIA',
    RESIDENCE_PROOF: 'COMPROVANTE_DE_RESIDENCIA',
    CRM: 'CRM',
    CARTAO_DO_CIDADAO: 'CARTAO_DO_CIDADAO',
    CITIZEN_CARD: 'CARTAO_DO_CIDADAO',
    CTPS: 'CTPS',
    CTPS_DIGITAL: 'CTPS',
    CARTEIRA_DE_TRABALHO: 'CTPS',
    CARTEIRA_DE_TRABALHO_DIGITAL: 'CTPS',
    PIS: 'PIS',
    CNIS: 'PIS',
  };
  return candidate && aliases[candidate] && documentTypes.includes(aliases[candidate])
    ? aliases[candidate]
    : 'DESCONHECIDO';
}

function marriage(values: UnknownRecord, type: ExtractedDocument['documentType']): MarriageDetails | null {
  if (type !== 'CERTIDAO_DE_CASAMENTO' && type !== 'CERTIDAO_DE_UNIAO_ESTAVEL') return null;
  return {
    spouse1FullName: text(values.marriageSpouse1FullName),
    spouse2FullName: text(values.marriageSpouse2FullName),
    marriageDate: date(values.marriageDate),
    registryOffice: text(values.marriageRegistryOffice),
    registrationNumber: text(values.marriageRegistrationNumber),
    book: text(values.marriageBook),
    sheet: text(values.marriageSheet),
    term: text(values.marriageTerm),
  };
}

function voter(values: UnknownRecord, type: ExtractedDocument['documentType']): VoterDetails | null {
  if (type !== 'TITULO_DE_ELEITOR') return null;
  return {
    registrationNumber: numericDigits(values.voterRegistrationNumber),
    zone: text(values.voterZone),
    section: text(values.voterSection),
    municipality: text(values.voterMunicipality),
    issueDate: date(values.voterIssueDate),
  };
}

function military(values: UnknownRecord, type: ExtractedDocument['documentType']): MilitaryDetails | null {
  if (type !== 'ALISTAMENTO_MILITAR') return null;
  return { registrationNumber: numericDigits(values.militaryRegistrationNumber) };
}

function residence(values: UnknownRecord, type: ExtractedDocument['documentType'], fallback?: ResidenceFallback): ResidenceDetails | null {
  if (type !== 'COMPROVANTE_DE_RESIDENCIA') return null;
  const structuredPostalCode = numericDigits(values.residencePostalCode);
  return {
    issuer: text(values.residenceIssuer) ?? fallback?.issuer ?? null,
    issueDate: date(values.residenceIssueDate) ?? fallback?.issueDate ?? null,
    dueDate: verifiedResidenceDueDate(fallback),
    referenceMonth: referenceMonth(values.residenceReferenceMonth) ?? fallback?.referenceMonth ?? null,
    street: reconcileResidenceStreet(values.residenceStreet, fallback, structuredPostalCode) ?? null, number: text(values.residenceNumber) ?? fallback?.number ?? null, complement: text(values.residenceComplement),
    neighborhood: reconcileResidenceText(values.residenceNeighborhood, fallback?.neighborhood) ?? null, city: city(values.residenceCity) ?? fallback?.city ?? null,
    state: stateAbbreviation(values.residenceState) ?? fallback?.state ?? null, postalCode: structuredPostalCode ?? fallback?.postalCode ?? null,
  };
}

function crm(values: UnknownRecord, type: ExtractedDocument['documentType']): CrmDetails | null {
  if (type !== 'CRM') return null;
  return { registrationNumber: numericDigits(values.crmRegistrationNumber), state: stateAbbreviation(values.crmState) };
}

function citizenCard(values: UnknownRecord, type: ExtractedDocument['documentType']): CitizenCardDetails | null {
  if (type !== 'CARTAO_DO_CIDADAO') return null;
  return {
    cardNumber: numericDigits(values.citizenCardNumber),
    cardIssueNumber: numericDigits(values.citizenCardIssueNumber),
    issueDate: date(values.citizenCardIssueDate),
    issuer: text(values.citizenCardIssuer),
  };
}

function workCardFormat(value: unknown): WorkCardDetails['format'] {
  const source = text(value)?.normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase();
  if (!source) return null;
  if (source.includes('DIGITAL')) return 'DIGITAL';
  if (source.includes('FISICA')) return 'FISICA';
  return null;
}

function workCardSeries(value: unknown): string | null {
  const source = text(value);
  return source?.replace(/\s*[-/]\s*[A-Z]{2}\b/iu, '').trim() || null;
}

function workCard(values: UnknownRecord, type: ExtractedDocument['documentType'], formatOverride?: WorkCardDetails['format']): WorkCardDetails | null {
  if (type !== 'CTPS') return null;
  return {
    format: workCardFormat(values.workCardFormat) ?? formatOverride ?? null,
    number: numericDigits(values.workCardNumber),
    series: workCardSeries(values.workCardSeries),
    state: stateAbbreviation(values.workCardState),
    issueDate: date(values.workCardIssueDate),
  };
}

function pis(type: ExtractedDocument['documentType'], override?: PisDetails): PisDetails | null {
  if (type !== 'PIS') return null;
  return {
    nit: override?.nit ?? null,
    administrator: override?.administrator ?? null,
    registrationDate: date(override?.registrationDate) ?? null,
  };
}

function customOutput(root: unknown): UnknownRecord {
  const rootRecord = record(root);
  const directInference = record(rootRecord?.inference_result);
  if (directInference) return directInference;

  const segments = Array.isArray(rootRecord?.outputSegments) ? rootRecord.outputSegments : [];
  const first = record(segments[0]);
  return record(first?.customOutput)?.inference_result && record(record(first?.customOutput)?.inference_result)
    ? record(record(first?.customOutput)?.inference_result)!
    : rootRecord ?? {};
}

/**
 * Internal helper used while reconciling an address page. The BDA can provide
 * a postal code even when it leaves documentType blank for that individual
 * page; the public mapper correctly keeps that page as unknown, but the OCR
 * selector can still use the postal code as an objective address signal.
 */
export function bdaResidencePostalCode(raw: unknown) {
  return numericDigits(customOutput(raw).residencePostalCode);
}

export function mapBdaResult(raw: unknown, options?: { rgOverride?: string | null; workCardFormatOverride?: WorkCardDetails['format']; suppressWorkCardClassification?: boolean; documentTypeOverride?: ExtractedDocument['documentType']; pisOverride?: PisDetails; residenceOverride?: ResidenceFallback | null }): ExtractedDocument {
  const values = customOutput(raw);
  const bdaDocumentType = options?.documentTypeOverride ?? documentType(values.documentType);
  const shouldUseCtpsFallback = !options?.suppressWorkCardClassification
    && Boolean(workCardFormat(values.workCardFormat) || options?.workCardFormatOverride);
  const classifiedType = options?.suppressWorkCardClassification && bdaDocumentType === 'CTPS'
    ? 'DESCONHECIDO'
    : bdaDocumentType === 'DESCONHECIDO'
      ? (shouldUseCtpsFallback ? 'CTPS' : options?.residenceOverride ? 'COMPROVANTE_DE_RESIDENCIA' : bdaDocumentType)
    : bdaDocumentType;
  const isMarriageCertificate = classifiedType === 'CERTIDAO_DE_CASAMENTO' || classifiedType === 'CERTIDAO_DE_UNIAO_ESTAVEL';
  const isCitizenCard = classifiedType === 'CARTAO_DO_CIDADAO';
  const isWorkCard = classifiedType === 'CTPS';
  const isPis = classifiedType === 'PIS';
  const isResidenceProof = classifiedType === 'COMPROVANTE_DE_RESIDENCIA';
  const isUnknown = classifiedType === 'DESCONHECIDO';
  return {
    documentType: classifiedType,
    fullName: isMarriageCertificate ? null : fullName(values.fullName),
    cpf: isMarriageCertificate || isCitizenCard || isResidenceProof || isUnknown ? null : cpf(values.cpf),
    rg: isMarriageCertificate || isCitizenCard || isWorkCard || isResidenceProof || isUnknown || isPis ? null : (classifiedType === 'RG' && options?.rgOverride !== undefined
      ? digits(options.rgOverride)
      : digits(values.rg)),
    cnh: isMarriageCertificate || isCitizenCard || isWorkCard || isPis ? null : digits(values.cnh),
    passportNumber: isMarriageCertificate || isCitizenCard || isWorkCard || isPis ? null : digits(values.passportNumber),
    birthDate: isMarriageCertificate || isCitizenCard ? null : date(values.birthDate),
    issuingAuthority: isMarriageCertificate || isCitizenCard || isWorkCard || isPis ? null : text(values.issuingAuthority),
    state: isMarriageCertificate || isCitizenCard || isWorkCard || isPis ? null : stateAbbreviation(values.state),
    marriage: marriage(values, classifiedType),
    voter: voter(values, classifiedType),
    military: military(values, classifiedType),
    residence: residence(values, classifiedType, options?.residenceOverride ?? undefined),
    crm: crm(values, classifiedType),
    citizenCard: citizenCard(values, classifiedType),
    workCard: workCard(values, classifiedType, options?.workCardFormatOverride),
    pis: pis(classifiedType, options?.pisOverride),
  };
}

function mergeField(values: Array<string | null>) {
  const distinct = [...new Set(values.filter((value): value is string => Boolean(value)))];
  return distinct.length === 1 ? distinct[0] : null;
}

function documentsOfType(documents: ExtractedDocument[], type: ExtractedDocument['documentType']) {
  return documents.filter((document) => document.documentType === type);
}

function mergeMarriage(documents: ExtractedDocument[], type: ExtractedDocument['documentType']): MarriageDetails | null {
  if (type !== 'CERTIDAO_DE_CASAMENTO' && type !== 'CERTIDAO_DE_UNIAO_ESTAVEL') return null;
  const matches = documentsOfType(documents, type);
  return {
    spouse1FullName: mergeField(matches.map((document) => document.marriage?.spouse1FullName ?? null)),
    spouse2FullName: mergeField(matches.map((document) => document.marriage?.spouse2FullName ?? null)),
    marriageDate: mergeField(matches.map((document) => document.marriage?.marriageDate ?? null)),
    registryOffice: mergeField(matches.map((document) => document.marriage?.registryOffice ?? null)),
    registrationNumber: mergeField(matches.map((document) => document.marriage?.registrationNumber ?? null)),
    book: mergeField(matches.map((document) => document.marriage?.book ?? null)),
    sheet: mergeField(matches.map((document) => document.marriage?.sheet ?? null)),
    term: mergeField(matches.map((document) => document.marriage?.term ?? null)),
  };
}

function mergeVoter(documents: ExtractedDocument[], type: ExtractedDocument['documentType']): VoterDetails | null {
  if (type !== 'TITULO_DE_ELEITOR') return null;
  const matches = documentsOfType(documents, type);
  return {
      registrationNumber: mergeField(matches.map((document) => document.voter?.registrationNumber ?? null)),
      zone: mergeField(matches.map((document) => document.voter?.zone ?? null)),
      section: mergeField(matches.map((document) => document.voter?.section ?? null)),
      municipality: mergeField(matches.map((document) => document.voter?.municipality ?? null)),
      issueDate: mergeField(matches.map((document) => document.voter?.issueDate ?? null)),
  };
}

function mergeMilitary(documents: ExtractedDocument[], type: ExtractedDocument['documentType']): MilitaryDetails | null {
  if (type !== 'ALISTAMENTO_MILITAR') return null;
  return { registrationNumber: mergeField(documentsOfType(documents, type).map((document) => document.military?.registrationNumber ?? null)) };
}

function mergeResidence(documents: ExtractedDocument[], type: ExtractedDocument['documentType']): ResidenceDetails | null {
  if (type !== 'COMPROVANTE_DE_RESIDENCIA') return null;
  const matches = documentsOfType(documents, type);
  return {
    issuer: mergeField(matches.map((document) => document.residence?.issuer ?? null)),
    issueDate: mergeField(matches.map((document) => document.residence?.issueDate ?? null)),
    dueDate: mergeField(matches.map((document) => document.residence?.dueDate ?? null)),
    referenceMonth: mergeField(matches.map((document) => document.residence?.referenceMonth ?? null)),
    street: mergeField(matches.map((document) => document.residence?.street ?? null)),
    number: mergeField(matches.map((document) => document.residence?.number ?? null)),
    complement: mergeField(matches.map((document) => document.residence?.complement ?? null)),
    neighborhood: mergeField(matches.map((document) => document.residence?.neighborhood ?? null)),
    city: mergeField(matches.map((document) => document.residence?.city ?? null)),
    state: mergeField(matches.map((document) => document.residence?.state ?? null)),
    postalCode: mergeField(matches.map((document) => document.residence?.postalCode ?? null)),
  };
}

function mergeCrm(documents: ExtractedDocument[], type: ExtractedDocument['documentType']): CrmDetails | null {
  if (type !== 'CRM') return null;
  const matches = documentsOfType(documents, type);
  return {
    registrationNumber: mergeField(matches.map((document) => document.crm?.registrationNumber ?? null)),
    state: mergeField(matches.map((document) => document.crm?.state ?? null)),
  };
}

function mergeCitizenCard(documents: ExtractedDocument[], type: ExtractedDocument['documentType']): CitizenCardDetails | null {
  if (type !== 'CARTAO_DO_CIDADAO') return null;
  const matches = documentsOfType(documents, type);
  return {
    cardNumber: mergeField(matches.map((document) => document.citizenCard?.cardNumber ?? null)),
    cardIssueNumber: mergeField(matches.map((document) => document.citizenCard?.cardIssueNumber ?? null)),
    issueDate: mergeField(matches.map((document) => document.citizenCard?.issueDate ?? null)),
    issuer: mergeField(matches.map((document) => document.citizenCard?.issuer ?? null)),
  };
}

function mergeWorkCard(documents: ExtractedDocument[], type: ExtractedDocument['documentType']): WorkCardDetails | null {
  if (type !== 'CTPS') return null;
  const matches = documentsOfType(documents, type);
  const formats = [...new Set(matches.map((document) => document.workCard?.format).filter((format): format is NonNullable<WorkCardDetails['format']> => Boolean(format)))];
  return {
    format: formats.length === 1 ? formats[0] : null,
    number: mergeField(matches.map((document) => document.workCard?.number ?? null)),
    series: mergeField(matches.map((document) => document.workCard?.series ?? null)),
    state: mergeField(matches.map((document) => document.workCard?.state ?? null)),
    issueDate: mergeField(matches.map((document) => document.workCard?.issueDate ?? null)),
  };
}

function mergePis(documents: ExtractedDocument[], type: ExtractedDocument['documentType']): PisDetails | null {
  if (type !== 'PIS') return null;
  const matches = documentsOfType(documents, type);
  return {
    nit: mergeField(matches.map((document) => document.pis?.nit ?? null)),
    administrator: mergeField(matches.map((document) => document.pis?.administrator ?? null)),
    registrationDate: mergeField(matches.map((document) => document.pis?.registrationDate ?? null)),
  };
}

export function mergeExtractedDocuments(documents: ExtractedDocument[]): ExtractedDocument {
  if (documents.length === 0) throw new Error('At least one extracted document is required.');
  const documentTypes = [...new Set(documents.map((document) => document.documentType).filter((type) => type !== 'DESCONHECIDO'))];
  // A CTPS is commonly split into a cover and internal pages. When an
  // explicit CTPS heading was found on one page, it is stronger evidence than
  // a generic RG-like number that BDA can assign to an internal page.
  const classifiedType = documentTypes.includes('CTPS')
    ? 'CTPS'
    : documentTypes.length === 1 ? documentTypes[0] : 'DESCONHECIDO';
  const isWorkCard = classifiedType === 'CTPS';
  const isPis = classifiedType === 'PIS';
  return {
    documentType: classifiedType,
    fullName: mergeField(documents.map((document) => document.fullName)),
    cpf: mergeField(documents.map((document) => document.cpf)),
    rg: isWorkCard || isPis ? null : mergeField(documents.map((document) => document.rg)),
    cnh: isWorkCard || isPis ? null : mergeField(documents.map((document) => document.cnh)),
    passportNumber: isWorkCard || isPis ? null : mergeField(documents.map((document) => document.passportNumber)),
    birthDate: mergeField(documents.map((document) => document.birthDate)),
    issuingAuthority: isWorkCard || isPis ? null : mergeField(documents.map((document) => document.issuingAuthority)),
    state: isWorkCard || isPis ? null : mergeField(documents.map((document) => document.state)),
    marriage: mergeMarriage(documents, classifiedType),
    voter: mergeVoter(documents, classifiedType),
    military: mergeMilitary(documents, classifiedType),
    residence: mergeResidence(documents, classifiedType),
    crm: mergeCrm(documents, classifiedType),
    citizenCard: mergeCitizenCard(documents, classifiedType),
    workCard: mergeWorkCard(documents, classifiedType),
    pis: mergePis(documents, classifiedType),
  };
}
