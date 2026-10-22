import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import { badRequest, ok, parseBody, serverError } from '../lib/http';

const sqs = new SQSClient({});
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

type RunPayrollBody = { month?: unknown };

/**
 * Processamento assíncrono: a API só enfileira e responde 202.
 * Fechamento de folha é caro e não pode segurar a requisição HTTP.
 */
export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  const queueUrl = process.env.PAYROLL_QUEUE_URL;
  if (!queueUrl) return serverError('PAYROLL_QUEUE_URL não configurada');

  const body = parseBody<RunPayrollBody>(event.body);
  const month =
    typeof body?.month === 'string'
      ? body.month
      : new Date().toISOString().slice(0, 7); // mês corrente

  if (!MONTH_PATTERN.test(month)) {
    return badRequest('month deve estar no formato yyyy-mm');
  }

  try {
    const result = await sqs.send(
      new SendMessageCommand({
        QueueUrl: queueUrl,
        MessageBody: JSON.stringify({ month }),
      }),
    );

    return ok(
      {
        status: 'queued',
        month,
        jobId: result.MessageId,
        message: 'Fechamento enfileirado. Consulte GET /payroll/{month} em alguns segundos.',
      },
      202,
    );
  } catch (error) {
    console.error('runPayroll failed', error);
    return serverError('Não foi possível enfileirar o fechamento');
  }
}
