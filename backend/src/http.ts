import type { APIGatewayProxyResultV2 } from 'aws-lambda';

const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type,x-poc-access-key',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
  'content-type': 'application/json; charset=utf-8',
};

export class HttpError extends Error {
  constructor(readonly statusCode: number, message: string) {
    super(message);
  }
}

export function json(statusCode: number, payload: unknown): APIGatewayProxyResultV2 {
  return { statusCode, headers: corsHeaders, body: JSON.stringify(payload) };
}

export function noContent(): APIGatewayProxyResultV2 {
  return { statusCode: 204, headers: corsHeaders };
}

export function parseJson(body: string | undefined) {
  if (!body) throw new HttpError(400, 'Request body is required.');
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.');
  }
}
