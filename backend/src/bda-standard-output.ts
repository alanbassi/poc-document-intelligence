type UnknownRecord = Record<string, unknown>;
export type ResidenceOcrFallback = {
  issuer: string | null;
  issueDate: string | null;
  dueDate: string | null;
  referenceMonth: string | null;
  street: string | null;
  number: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  recipientStreet?: boolean;
};

export type PisOcrFallback = {
  nit: string | null;
  administrator: string | null;
  registrationDate: string | null;
};

function record(value: unknown): UnknownRecord | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as UnknownRecord : undefined;
}

function stringsFromTextLines(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((line) => {
    const candidate = record(line)?.text;
    return typeof candidate === 'string' && candidate.trim() ? [candidate] : [];
  });
}

function standardText(output: unknown): string | undefined {
  const root = record(output);
  const image = record(root?.image);
  const document = record(root?.document);
  const representation = record(document?.representation);
  const lines = stringsFromTextLines(image?.text_lines);
  const documentText = representation?.text;

  if (!lines.length && typeof documentText !== 'string') return undefined;
  return [...lines, typeof documentText === 'string' ? documentText : ''].join('\n');
}

/**
 * Returns `undefined` when the standard BDA OCR output is unavailable, and
 * `null` when it is available but does not contain an explicitly labelled RG.
 */
export function extractLabeledRgFromStandardOutput(output: unknown): string | null | undefined {
  const source = standardText(output);
  if (source === undefined) return undefined;
  const afterLabel = source.match(/(?:REGISTRO\s+GERAL|\bRG\b)[^\d]{0,40}(\d[\d./-]*)/iu);
  if (afterLabel) return afterLabel[1];

  // Some legacy layouts render the number between the two label words:
  // "REGISTRO 12.345.678-9 GERAL".
  const betweenLabelWords = source.match(/REGISTRO[^\d]{0,40}(\d[\d./-]*)[\s\S]{0,80}?GERAL/iu);
  return betweenLabelWords?.[1] ?? null;
}

/**
 * Uses only explicit CTPS headings returned by BDA standard OCR. It never
 * classifies employment contracts, CPF mentions or generic labour text as CTPS.
 */
export function extractCtpsFormatFromStandardOutput(output: unknown): 'FISICA' | 'DIGITAL' | null | undefined {
  const source = standardText(output);
  if (source === undefined) return undefined;
  if (/CARTEIRA\s+DE\s+TRABALHO\s+DIGITAL|\bCTPS\s+DIGITAL\b/iu.test(source)) return 'DIGITAL';
  if (/CARTEIRA\s+DE\s+TRABALHO\s+E\s+PREVID[ÊE]NCIA\s+SOCIAL/iu.test(source)) return 'FISICA';
  return null;
}

/**
 * CNIS/PIS statements can list a CTPS number among the person's registered
 * documents. That reference is not evidence that the uploaded file is a CTPS.
 */
export function isCnisOrPisStatementFromStandardOutput(output: unknown): boolean | undefined {
  const source = standardText(output);
  if (source === undefined) return undefined;
  return /\bCNIS\b/iu.test(source)
    || (/\bINSS\b/iu.test(source) && /\b(?:DADOS\s+CADASTRAIS|NIT|PIS)\b/iu.test(source));
}

/**
 * Identifies the CNIS cadastral statement associated with PIS/PASEP and reads
 * only fields that are explicitly labelled in the OCR text.
 */
export function extractPisFromStandardOutput(output: unknown): PisOcrFallback | null | undefined {
  const source = standardText(output);
  if (source === undefined) return undefined;
  const administrator = source.match(/ADMINISTRADOR\s+DO\s+NIT\s*:?\s*(PIS|PASEP)\b/iu)?.[1]?.toUpperCase() ?? null;
  if (!/\bCNIS\b/iu.test(source) && !administrator) return null;
  const nitCandidate = source.match(/\bNIT\b\s*:?\s*(\d[\d.\s-]{8,}\d)/iu)?.[1]
    ?? source.match(/(\d[\d.\s-]{8,}\d)\s*NIT\b/iu)?.[1]
    ?? null;
  const nitDigits = nitCandidate?.replace(/\D/gu, '') ?? null;
  return {
    nit: nitDigits?.length === 11 ? nitDigits : null,
    administrator,
    registrationDate: labelledDate(source, 'DATA\\s+DE\\s+CADASTRAMENTO'),
  };
}

export function mergePisOcrFallback(primary: PisOcrFallback | null | undefined, fallback: PisOcrFallback | null | undefined) {
  if (!primary) return fallback;
  if (!fallback) return primary;
  return {
    nit: primary.nit ?? fallback.nit,
    administrator: primary.administrator ?? fallback.administrator,
    registrationDate: primary.registrationDate ?? fallback.registrationDate,
  };
}

function labelledDate(source: string, label: string) {
  return source.match(new RegExp(`${label}[^\\d]{0,32}(\\d{1,2}[/-]\\d{1,2}[/-]\\d{4})`, 'iu'))?.[1] ?? null;
}

const portugueseMonths: Record<string, string> = {
  JANEIRO: '01', FEVEREIRO: '02', MARCO: '03', ABRIL: '04', MAIO: '05', JUNHO: '06',
  JULHO: '07', AGOSTO: '08', SETEMBRO: '09', OUTUBRO: '10', NOVEMBRO: '11', DEZEMBRO: '12',
};

function referenceMonthFromText(source: string) {
  const numeric = source.match(/MES\s+REFERENCIA[^\d]{0,20}(\d{2}\/\d{4})/iu)?.[1];
  if (numeric) return numeric;
  const monthName = source.match(/(?:MES\s+REFERENCIA|ESSA\s+CONTA\s+E\s+DE)[^\p{L}\d]{0,20}(JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\s+(20\d{2})/iu);
  return monthName ? `${portugueseMonths[monthName[1].toUpperCase()]}/${monthName[2]}` : null;
}

type AddressCandidate = Pick<ResidenceOcrFallback, 'street' | 'number' | 'postalCode'>;

function recipientAddressBeforePostalCode(source: string, expectedPostalCode?: string | null): AddressCandidate | null {
  const postalCodes = [...source.matchAll(/(?:CEP\s*)?(\d{5})(?:-|\s)?(\d{3})/giu)];
  const addressStart = /(?:^|\s)(?:R(?:UA)?\b|AV(?:ENIDA)?\b|ALAMEDA\b|ESTRADA\b|TRAVESSA\b|RODOVIA\b|PRACA\b)\.?\s*[:,-]?\s*/giu;

  for (const postalCode of postalCodes.reverse()) {
    const normalizedPostalCode = `${postalCode[1]}${postalCode[2]}`;
    if (expectedPostalCode && normalizedPostalCode !== expectedPostalCode) continue;
    const postalIndex = postalCode.index ?? -1;
    if (postalIndex < 0) continue;
    const prefix = source.slice(Math.max(0, postalIndex - 260), postalIndex);
    const starts = [...prefix.matchAll(addressStart)];
    const start = starts.at(-1);
    if (start?.index === undefined) continue;

    const candidate = prefix.slice(start.index).trim();
    const header = prefix.slice(0, start.index);
    const hasInstitutionalAddress = /\b(?:CNPJ|NOTA\s+FISCAL|NEOENERGIA|ELEKTRO|ELETROPAULO|DISTRIBUIDORA)\b/iu.test(header);
    if (!hasInstitutionalAddress) continue;
    if (candidate.length > 120 || /\b(?:CNPJ|INSTALACAO|NOTA\s+FISCAL|NEOENERGIA|ELEKTRO|REDES\s+S\.?A\.?)\b/iu.test(candidate)) continue;
    const parts = candidate.match(/^(.*?)(?:,|\s)\s*(\d{1,6})(?:\s+.*)?$/u);
    if (!parts?.[1] || !parts[2]) continue;

    return { street: parts[1].trim(), number: parts[2], postalCode: normalizedPostalCode };
  }

  return null;
}

/**
 * Conservative generic fallback for service bills and proof-of-residence documents.
 * It relies on document evidence instead of an allow-list of issuers.
 */
export function extractResidenceFromStandardOutput(output: unknown, expectedPostalCode?: string | null): ResidenceOcrFallback | null | undefined {
  const source = standardText(output);
  if (source === undefined) return undefined;
  const normalized = source.normalize('NFD').replace(/\p{Diacritic}/gu, '');
  const hasBillEvidence = /\b(FATURA|CONTA(?:\s+DE)?|NOTA\s+FISCAL|VENCIMENTO|TOTAL\s+A\s+PAGAR|FORNECIMENTO)\b/iu.test(normalized);
  if (!hasBillEvidence) return null;

  const addressSource = normalized.replace(/\s+/gu, ' ');
  const recipientAddress = recipientAddressBeforePostalCode(addressSource, expectedPostalCode);
  const address = addressSource.match(/(\b(?:R(?:UA)?\b|AV(?:ENIDA)?\b|ALAMEDA\b|ESTRADA\b|TRAVESSA\b|RODOVIA\b|PRACA\b)\.?\s*[-,]?\s*.+?)\s+(?:CEP\s*)?(\d{5})(?:-|\s)?(\d{3})\s+(.+?)\s*[/-]\s*([A-Z]{2})\b/iu);
  if (!address && !recipientAddress) return null;
  if (recipientAddress) {
    return {
      issuer: null,
      issueDate: labelledDate(normalized, 'DATA\\s+DE\\s+EMISSAO'),
      dueDate: labelledDate(normalized, 'VENCIMENTO'),
      referenceMonth: referenceMonthFromText(normalized),
      street: recipientAddress.street,
      number: recipientAddress.number,
      neighborhood: null,
      city: null,
      state: null,
      postalCode: recipientAddress.postalCode,
      recipientStreet: true,
    };
  }
  if (!address) return null;
  const addressLine = address[1].trim();
  const numberMatch = addressLine.match(/^(.*?)(?:,|\s)\s*(\d{1,6})(?:\s+(.*))?$/u);
  return {
    issuer: null,
    issueDate: labelledDate(normalized, 'DATA\\s+DE\\s+EMISSAO'),
    dueDate: labelledDate(normalized, 'VENCIMENTO'),
    referenceMonth: referenceMonthFromText(normalized),
    street: numberMatch?.[1]?.trim() ?? addressLine,
    number: numberMatch?.[2] ?? null,
    neighborhood: numberMatch?.[3]?.trim() ?? null,
    city: address[4].trim(),
    state: address[5],
    postalCode: `${address[2]}${address[3]}`,
  };
}
