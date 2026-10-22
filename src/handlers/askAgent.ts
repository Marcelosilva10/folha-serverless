import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { runAgent } from '../agent/agent';
import { badRequest, ok, parseBody, serverError } from '../lib/http';

type AskBody = { question?: unknown; month?: unknown };

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  const body = parseBody<AskBody>(event.body);
  const question = typeof body?.question === 'string' ? body.question.trim() : '';

  if (!question) return badRequest('Campo obrigatório: question');
  if (question.length > 500) return badRequest('Pergunta muito longa (máx. 500 caracteres)');

  const month =
    typeof body?.month === 'string' ? body.month : new Date().toISOString().slice(0, 7);

  try {
    const result = await runAgent({ question, month });
    return ok(result);
  } catch (error) {
    console.error('askAgent failed', error);
    return serverError('O agente não conseguiu responder agora');
  }
}
