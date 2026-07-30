import { documentTypes, type ExtractedDocument } from './types.js';

type UnknownRecord = Record<string, unknown>;

function record(value: unknown): UnknownRecord | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as UnknownRecord : undefined;
}

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return normalized || null;
}

function digits(value: unknown): string | null {
  const source = text(value);
  if (!source) return null;
  const normalized = source.replace(/[^a-zA-Z0-9]/g, '');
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

function documentType(value: unknown): ExtractedDocument['documentType'] {
  const candidate = text(value)?.toUpperCase();
  return candidate && documentTypes.includes(candidate as ExtractedDocument['documentType'])
    ? candidate as ExtractedDocument['documentType']
    : 'UNKNOWN';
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

export function mapBdaResult(raw: unknown): ExtractedDocument {
  const values = customOutput(raw);
  return {
    documentType: documentType(values.documentType),
    fullName: text(values.fullName),
    cpf: cpf(values.cpf),
    rg: digits(values.rg),
    cnh: digits(values.cnh),
    passportNumber: digits(values.passportNumber),
    birthDate: date(values.birthDate),
    issuingAuthority: text(values.issuingAuthority),
    state: text(values.state)?.toUpperCase() ?? null,
  };
}
