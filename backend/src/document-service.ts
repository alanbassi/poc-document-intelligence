import { randomUUID } from 'node:crypto';
import { GetDataAutomationStatusCommand, InvokeDataAutomationAsyncCommand } from '@aws-sdk/client-bedrock-data-automation-runtime';
import { GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand } from '@aws-sdk/client-s3';
import { GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { PDFDocument } from 'pdf-lib';
import { bda, dynamo, s3 } from './aws-clients.js';
import { config } from './config.js';
import { HttpError } from './http.js';
import { mapBdaResult } from './result-mapper.js';
import type { DocumentRecord, PublicDocumentResponse } from './types.js';

const acceptedContentTypes = new Set(['application/pdf', 'image/png', 'image/jpeg']);

type CreateUploadInput = { fileName: string; contentType: string; fileSize: number };

function expiry() {
  return Math.floor(Date.now() / 1000) + config.resultTtlDays * 24 * 60 * 60;
}

function safeExtension(contentType: string) {
  if (contentType === 'application/pdf') return 'pdf';
  if (contentType === 'image/png') return 'png';
  return 'jpg';
}

function validateUploadInput(input: CreateUploadInput) {
  if (!input || typeof input.fileName !== 'string' || typeof input.contentType !== 'string' || typeof input.fileSize !== 'number') {
    throw new HttpError(400, 'fileName, contentType and fileSize are required.');
  }
  if (!acceptedContentTypes.has(input.contentType)) throw new HttpError(415, 'Only PDF, PNG and JPEG files are supported.');
  if (!Number.isSafeInteger(input.fileSize) || input.fileSize <= 0 || input.fileSize > config.maxFileSizeBytes) {
    throw new HttpError(400, 'File size is outside the allowed limit.');
  }
}

async function getRecord(documentId: string): Promise<DocumentRecord> {
  const response = await dynamo.send(new GetCommand({ TableName: config.documentsTable, Key: { documentId } }));
  if (!response.Item) throw new HttpError(404, 'Document not found.');
  return response.Item as DocumentRecord;
}

function publicResponse(record: DocumentRecord): PublicDocumentResponse {
  return {
    documentId: record.documentId,
    status: record.status,
    ...(record.result ? { result: record.result } : {}),
    ...(record.status === 'FAILED' ? { error: 'Processing could not be completed.' } : {}),
  };
}

async function streamToBytes(body: unknown) {
  const stream = body as { transformToByteArray?: () => Promise<Uint8Array> } | undefined;
  if (!stream?.transformToByteArray) throw new Error('S3 object body is unavailable.');
  return stream.transformToByteArray();
}

async function validateUploadedObject(record: DocumentRecord) {
  const head = await s3.send(new HeadObjectCommand({ Bucket: config.dataBucket, Key: record.sourceKey }));
  if (!head.ContentLength || head.ContentLength > config.maxFileSizeBytes) {
    throw new HttpError(400, 'Uploaded file is outside the allowed size limit.');
  }
  if (head.ContentType !== record.contentType) throw new HttpError(400, 'Uploaded file type does not match the requested upload.');

  if (record.contentType === 'application/pdf') {
    const object = await s3.send(new GetObjectCommand({ Bucket: config.dataBucket, Key: record.sourceKey }));
    const pdf = await PDFDocument.load(await streamToBytes(object.Body), { ignoreEncryption: true });
    if (pdf.getPageCount() > 2) throw new HttpError(400, 'PDF files may contain at most two pages.');
  }
}

function outputPrefix(documentId: string) {
  return `s3://${config.dataBucket}/bda-output/${documentId}/`;
}

function inputUri(sourceKey: string) {
  return `s3://${config.dataBucket}/${sourceKey}`;
}

function bdaStatusToRecordStatus(status: string | undefined) {
  if (status === 'Success') return 'COMPLETED' as const;
  if (status === 'InProgress' || status === 'Created') return 'PROCESSING' as const;
  return 'FAILED' as const;
}

function s3LocationToKey(uri: string) {
  const prefix = `s3://${config.dataBucket}/`;
  if (!uri.startsWith(prefix)) throw new Error('BDA output location does not belong to the configured bucket.');
  return uri.slice(prefix.length);
}

export async function createUpload(input: CreateUploadInput) {
  validateUploadInput(input);
  const documentId = randomUUID();
  const sourceKey = `uploads/${documentId}/source.${safeExtension(input.contentType)}`;
  const record: DocumentRecord = { ...input, documentId, sourceKey, status: 'UPLOAD_PENDING', expiresAt: expiry() };
  await dynamo.send(new PutCommand({ TableName: config.documentsTable, Item: record, ConditionExpression: 'attribute_not_exists(documentId)' }));
  const uploadUrl = await getSignedUrl(s3, new PutObjectCommand({
    Bucket: config.dataBucket,
    Key: sourceKey,
    ContentType: input.contentType,
    ServerSideEncryption: 'aws:kms',
    SSEKMSKeyId: config.kmsKeyArn,
  }), { expiresIn: config.uploadExpiresSeconds });
  return {
    documentId,
    uploadUrl,
    uploadHeaders: {
      'content-type': input.contentType,
      'x-amz-server-side-encryption': 'aws:kms',
      'x-amz-server-side-encryption-aws-kms-key-id': config.kmsKeyArn,
    },
    expiresInSeconds: config.uploadExpiresSeconds,
  };
}

export async function completeUpload(documentId: string) {
  const record = await getRecord(documentId);
  if (record.status !== 'UPLOAD_PENDING') return publicResponse(record);

  await validateUploadedObject(record);
  try {
    await dynamo.send(new UpdateCommand({
      TableName: config.documentsTable,
      Key: { documentId },
      UpdateExpression: 'SET #status = :status',
      ConditionExpression: '#status = :pending',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':status': 'PROCESSING', ':pending': 'UPLOAD_PENDING' },
    }));
  } catch (error) {
    if ((error as { name?: string }).name === 'ConditionalCheckFailedException') return publicResponse(await getRecord(documentId));
    throw error;
  }

  let invocationArn: string;
  try {
    const invocation = await bda.send(new InvokeDataAutomationAsyncCommand({
      clientToken: documentId.replaceAll('-', ''),
      dataAutomationConfiguration: { dataAutomationProjectArn: config.bdaProjectArn, stage: 'LIVE' },
      dataAutomationProfileArn: config.bdaProfileArn,
      inputConfiguration: { s3Uri: inputUri(record.sourceKey) },
      outputConfiguration: { s3Uri: outputPrefix(documentId) },
      encryptionConfiguration: { kmsKeyId: config.kmsKeyArn },
    }));
    if (!invocation.invocationArn) throw new Error('BDA did not return an invocation ARN.');
    invocationArn = invocation.invocationArn;
  } catch (error) {
    await dynamo.send(new UpdateCommand({
      TableName: config.documentsTable,
      Key: { documentId },
      UpdateExpression: 'SET #status = :status, errorCode = :errorCode',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':status': 'FAILED', ':errorCode': 'BDA_START_FAILED' },
    }));
    throw error;
  }

  const updated = await dynamo.send(new UpdateCommand({
    TableName: config.documentsTable,
    Key: { documentId },
    UpdateExpression: 'SET #status = :status, invocationArn = :invocationArn',
    ExpressionAttributeNames: { '#status': 'status' },
    ExpressionAttributeValues: { ':status': 'PROCESSING', ':invocationArn': invocationArn },
    ReturnValues: 'ALL_NEW',
  }));
  return publicResponse(updated.Attributes as DocumentRecord);
}

async function readBdaOutput(s3Uri: string) {
  const outputKey = s3LocationToKey(s3Uri);
  const key = outputKey.endsWith('.json')
    ? outputKey
    : (await s3.send(new ListObjectsV2Command({ Bucket: config.dataBucket, Prefix: outputKey }))).Contents
      ?.map((item) => item.Key)
      .find((item): item is string => Boolean(item?.endsWith('.json')));
  if (!key) throw new Error('BDA completed without a JSON output file.');
  const object = await s3.send(new GetObjectCommand({ Bucket: config.dataBucket, Key: key }));
  const output = JSON.parse(new TextDecoder().decode(await streamToBytes(object.Body))) as unknown;
  const metadata = output && typeof output === 'object' ? output as Record<string, unknown> : undefined;
  const assets = Array.isArray(metadata?.output_metadata) ? metadata.output_metadata : [];
  const firstAsset = assets[0] && typeof assets[0] === 'object' ? assets[0] as Record<string, unknown> : undefined;
  const segments = Array.isArray(firstAsset?.segment_metadata) ? firstAsset.segment_metadata : [];
  const firstSegment = segments[0] && typeof segments[0] === 'object' ? segments[0] as Record<string, unknown> : undefined;
  const customOutputPath = firstSegment?.custom_output_path;

  if (typeof customOutputPath === 'string') return readBdaOutput(customOutputPath);
  return output;
}

export async function getDocument(documentId: string) {
  const record = await getRecord(documentId);
  if (record.status !== 'PROCESSING' || !record.invocationArn) return publicResponse(record);

  const status = await bda.send(new GetDataAutomationStatusCommand({ invocationArn: record.invocationArn }));
  const nextStatus = bdaStatusToRecordStatus(status.status);
  if (nextStatus === 'PROCESSING') return publicResponse(record);

  if (nextStatus === 'FAILED') {
    const updated = await dynamo.send(new UpdateCommand({
      TableName: config.documentsTable,
      Key: { documentId },
      UpdateExpression: 'SET #status = :status, errorCode = :errorCode',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':status': 'FAILED', ':errorCode': status.status ?? 'Unknown' },
      ReturnValues: 'ALL_NEW',
    }));
    return publicResponse(updated.Attributes as DocumentRecord);
  }

  const outputUri = status.outputConfiguration?.s3Uri;
  if (!outputUri) throw new Error('BDA completed without an output location.');
  const result = mapBdaResult(await readBdaOutput(outputUri));
  const updated = await dynamo.send(new UpdateCommand({
    TableName: config.documentsTable,
    Key: { documentId },
    UpdateExpression: 'SET #status = :status, #result = :result',
    ExpressionAttributeNames: { '#status': 'status', '#result': 'result' },
    ExpressionAttributeValues: { ':status': 'COMPLETED', ':result': result },
    ReturnValues: 'ALL_NEW',
  }));
  return publicResponse(updated.Attributes as DocumentRecord);
}
