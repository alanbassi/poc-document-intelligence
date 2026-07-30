import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { config } from './config.js';
import { completeUpload, createUpload, getDocument } from './document-service.js';
import { HttpError, json, noContent, parseJson } from './http.js';

function assertAccessKey(headers: Record<string, string | undefined>) {
  if (!config.accessKey) return;
  const accessKey = headers['x-poc-access-key'] ?? headers['X-POC-Access-Key'];
  if (accessKey !== config.accessKey) throw new HttpError(401, 'Invalid access key.');
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  try {
    if (event.requestContext.http.method === 'OPTIONS') return noContent();
    assertAccessKey(event.headers);

    const method = event.requestContext.http.method;
    const path = event.rawPath;
    if (method === 'POST' && path === '/v1/documents') return json(201, await createUpload(parseJson(event.body) as never));

    const complete = path.match(/^\/v1\/documents\/([^/]+)\/complete$/);
    if (method === 'POST' && complete) return json(200, await completeUpload(complete[1]));

    const document = path.match(/^\/v1\/documents\/([^/]+)$/);
    if (method === 'GET' && document) return json(200, await getDocument(document[1]));

    return json(404, { message: 'Route not found.' });
  } catch (error) {
    if (error instanceof HttpError) return json(error.statusCode, { message: error.message });
    console.error('Unexpected processing error', {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message : undefined,
    });
    return json(500, { message: 'An unexpected processing error occurred.' });
  }
};
