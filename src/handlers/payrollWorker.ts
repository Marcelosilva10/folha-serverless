import type { SQSBatchResponse, SQSEvent } from 'aws-lambda';
import { listEmployees, putPayrollItem, putPayrollSummary } from '../lib/dynamo';
import { buildPayrollSummary, calculatePayrollItem } from '../domain/payroll';

/**
 * Consumer da fila de fechamento.
 * Idempotente por desenho: recalcula e sobrescreve os itens do mês.
 */
export async function handler(event: SQSEvent): Promise<SQSBatchResponse> {
  const batchItemFailures: SQSBatchResponse['batchItemFailures'] = [];

  for (const record of event.Records) {
    try {
      const { month } = JSON.parse(record.body) as { month?: string };
      if (!month) throw new Error('mensagem sem month');

      const employees = await listEmployees();
      if (employees.length === 0) {
        console.warn(`Nenhum colaborador cadastrado para ${month}`);
      }

      const items = employees.map(calculatePayrollItem);

      for (const item of items) {
        await putPayrollItem(month, item);
      }

      const summary = buildPayrollSummary(month, items);
      await putPayrollSummary(summary);

      console.log(
        `Folha ${month} processada: ${summary.employeeCount} colaboradores, ` +
          `custo total ${summary.totalEmployerCost} centavos`,
      );
    } catch (error) {
      console.error('payrollWorker failed', error);
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }

  return { batchItemFailures };
}
