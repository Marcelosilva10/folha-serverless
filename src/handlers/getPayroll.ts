import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { getPayroll } from '../lib/dynamo';
import { badRequest, notFound, ok, serverError } from '../lib/http';

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  const month = event.pathParameters?.month ?? '';

  if (!MONTH_PATTERN.test(month)) {
    return badRequest('month deve estar no formato yyyy-mm');
  }

  try {
    const { summary, items } = await getPayroll(month);
    if (!summary) {
      return notFound(`Folha de ${month} ainda não processada`);
    }
    return ok({ summary, items });
  } catch (error) {
    console.error('getPayroll failed', error);
    return serverError('Não foi possível consultar a folha');
  }
}
