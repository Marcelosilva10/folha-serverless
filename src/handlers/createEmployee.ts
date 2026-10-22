import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { randomUUID } from 'node:crypto';
import { putEmployee } from '../lib/dynamo';
import { badRequest, created, parseBody, serverError, toCents } from '../lib/http';

type CreateEmployeeBody = {
  name?: unknown;
  role?: unknown;
  department?: unknown;
  grossSalary?: unknown;
  dependents?: unknown;
};

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  const body = parseBody<CreateEmployeeBody>(event.body);

  if (!body) return badRequest('JSON inválido');

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const role = typeof body.role === 'string' ? body.role.trim() : '';
  const department = typeof body.department === 'string' ? body.department.trim() : '';
  const grossSalary = toCents(body.grossSalary);
  const dependents = typeof body.dependents === 'number' ? body.dependents : 0;

  if (!name || !role || !department) {
    return badRequest('Campos obrigatórios: name, role, department');
  }
  if (grossSalary === null) {
    return badRequest('grossSalary deve ser um número positivo em reais');
  }
  if (!Number.isInteger(dependents) || dependents < 0 || dependents > 20) {
    return badRequest('dependents deve ser um inteiro entre 0 e 20');
  }

  const employee = {
    id: randomUUID(),
    name,
    role,
    department,
    grossSalary,
    dependents,
    hiredAt: new Date().toISOString().slice(0, 10),
  };

  try {
    await putEmployee(employee);
    return created(employee);
  } catch (error) {
    console.error('createEmployee failed', error);
    return serverError('Não foi possível criar o colaborador');
  }
}
