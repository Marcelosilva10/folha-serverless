import type { APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { listEmployees } from '../lib/dynamo';
import { ok, serverError } from '../lib/http';

export async function handler(): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    const employees = await listEmployees();
    return ok({ count: employees.length, employees });
  } catch (error) {
    console.error('listEmployees failed', error);
    return serverError('Não foi possível listar os colaboradores');
  }
}
