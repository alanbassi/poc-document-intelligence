const required = [
  'DATA_BUCKET',
  'DOCUMENTS_TABLE',
  'KMS_KEY_ARN',
  'BDA_PROJECT_ARN',
  'BDA_DOCUMENT_BLUEPRINT_ARN',
  'BDA_IMAGE_BLUEPRINT_ARN',
  'BDA_PROFILE_ARN',
] as const;

function requiredValue(name: (typeof required)[number]) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function positiveInteger(name: string, fallback: number) {
  const value = process.env[name];
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) throw new Error(`Invalid ${name}`);
  return parsed;
}

export const config = {
  dataBucket: requiredValue('DATA_BUCKET'),
  documentsTable: requiredValue('DOCUMENTS_TABLE'),
  kmsKeyArn: requiredValue('KMS_KEY_ARN'),
  bdaProjectArn: requiredValue('BDA_PROJECT_ARN'),
  bdaDocumentBlueprintArn: requiredValue('BDA_DOCUMENT_BLUEPRINT_ARN'),
  bdaImageBlueprintArn: requiredValue('BDA_IMAGE_BLUEPRINT_ARN'),
  bdaProfileArn: requiredValue('BDA_PROFILE_ARN'),
  resultTtlDays: positiveInteger('RESULT_TTL_DAYS', 7),
  maxFileSizeBytes: positiveInteger('MAX_FILE_SIZE_BYTES', 10 * 1024 * 1024),
  uploadExpiresSeconds: positiveInteger('UPLOAD_EXPIRES_SECONDS', 300),
  accessKey: process.env.POC_ACCESS_KEY?.trim() || undefined,
};
