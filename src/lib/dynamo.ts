import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type { Employee, PayrollItem, PayrollSummary } from '../domain/types';

const client = new DynamoDBClient({});
export const ddb = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true },
});

const TABLE_NAME = (): string => {
  const name = process.env.TABLE_NAME;
  if (!name) throw new Error('TABLE_NAME não configurado');
  return name;
};

/**
 * Single-table design:
 *
 *   Employee     PK=EMP#<id>        SK=PROFILE     GSI1PK=EMPLOYEE  GSI1SK=EMP#<id>
 *   PayrollItem  PK=PAYROLL#<yyyy-mm> SK=EMP#<id>
 *   Summary      PK=PAYROLL#<yyyy-mm> SK=SUMMARY
 */

export function employeeKeys(id: string) {
  return {
    PK: `EMP#${id}`,
    SK: 'PROFILE',
    GSI1PK: 'EMPLOYEE',
    GSI1SK: `EMP#${id}`,
  };
}

export function payrollItemKeys(month: string, employeeId: string) {
  return { PK: `PAYROLL#${month}`, SK: `EMP#${employeeId}` };
}

export function payrollSummaryKeys(month: string) {
  return { PK: `PAYROLL#${month}`, SK: 'SUMMARY' };
}

export async function putEmployee(employee: Employee): Promise<void> {
  await ddb.send(
    new PutCommand({
      TableName: TABLE_NAME(),
      Item: { ...employeeKeys(employee.id), entity: 'EMPLOYEE', ...employee },
    }),
  );
}

export async function listEmployees(): Promise<Employee[]> {
  const items: Employee[] = [];
  let exclusiveStartKey: Record<string, unknown> | undefined;

  do {
    const result = await ddb.send(
      new QueryCommand({
        TableName: TABLE_NAME(),
        IndexName: 'GSI1',
        KeyConditionExpression: 'GSI1PK = :pk',
        ExpressionAttributeValues: { ':pk': 'EMPLOYEE' },
        ExclusiveStartKey: exclusiveStartKey,
      }),
    );

    for (const item of result.Items ?? []) {
      if (item.entity === 'EMPLOYEE') items.push(item as Employee);
    }
    exclusiveStartKey = result.LastEvaluatedKey;
  } while (exclusiveStartKey);

  return items.sort((a, b) => a.name.localeCompare(b.name));
}

export async function putPayrollItem(month: string, item: PayrollItem): Promise<void> {
  await ddb.send(
    new PutCommand({
      TableName: TABLE_NAME(),
      Item: { ...payrollItemKeys(month, item.employeeId), entity: 'PAYROLL_ITEM', ...item },
    }),
  );
}

export async function putPayrollSummary(summary: PayrollSummary): Promise<void> {
  await ddb.send(
    new PutCommand({
      TableName: TABLE_NAME(),
      Item: { ...payrollSummaryKeys(summary.month), entity: 'PAYROLL_SUMMARY', ...summary },
    }),
  );
}

export async function getPayroll(month: string): Promise<{
  summary: PayrollSummary | null;
  items: PayrollItem[];
}> {
  const result = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME(),
      KeyConditionExpression: 'PK = :pk',
      ExpressionAttributeValues: { ':pk': `PAYROLL#${month}` },
    }),
  );

  const rows = result.Items ?? [];
  const summary = (rows.find((row) => row.entity === 'PAYROLL_SUMMARY') as PayrollSummary) ?? null;
  const items = rows.filter((row) => row.entity === 'PAYROLL_ITEM') as PayrollItem[];

  return { summary, items };
}
