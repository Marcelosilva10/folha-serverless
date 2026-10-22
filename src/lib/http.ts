import type { APIGatewayProxyStructuredResultV2 } from 'aws-lambda';

const CORS_HEADERS = {
  'content-type': 'application/json',
  'access-control-allow-origin': '*',
};

export function ok(body: unknown, statusCode = 200): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(body),
  };
}

export function created(body: unknown): APIGatewayProxyStructuredResultV2 {
  return ok(body, 201);
}

export function badRequest(message: string, details?: unknown): APIGatewayProxyStructuredResultV2 {
  return ok({ error: 'bad_request', message, details }, 400);
}

export function notFound(message = 'Recurso não encontrado'): APIGatewayProxyStructuredResultV2 {
  return ok({ error: 'not_found', message }, 404);
}

export function serverError(message = 'Erro interno'): APIGatewayProxyStructuredResultV2 {
  return ok({ error: 'internal_error', message }, 500);
}

export function parseBody<T>(raw: string | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** Valida e converte reais para centavos. */
export function toCents(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100);
}

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
