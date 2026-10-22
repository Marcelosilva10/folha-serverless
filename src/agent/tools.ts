import { getPayroll, listEmployees } from '../lib/dynamo';
import { calculateEmployerCost, calculatePayrollItem } from '../domain/payroll';
import type { Employee } from '../domain/types';

/**
 * Ferramentas que o LLM pode chamar.
 * O modelo NUNCA calcula folha: ele só escolhe a ferramenta e interpreta o
 * resultado. Cálculo determinístico fica no código.
 */

export const toolDefinitions = [
  {
    type: 'function' as const,
    function: {
      name: 'get_headcount',
      description: 'Retorna o número total de colaboradores e a distribuição por departamento.',
      parameters: { type: 'object', properties: {}, required: [] as string[] },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'get_payroll_summary',
      description:
        'Retorna o resumo da folha de um mês: custo total para a empresa, total líquido, encargos e quebra por departamento.',
      parameters: {
        type: 'object',
        properties: {
          month: { type: 'string', description: 'Competência no formato yyyy-mm' },
        },
        required: ['month'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'simulate_hiring',
      description:
        'Simula o custo mensal e anual de contratar N pessoas com determinado cargo e salário bruto mensal (em reais).',
      parameters: {
        type: 'object',
        properties: {
          role: { type: 'string', description: 'Cargo, ex.: Engenheiro de Software' },
          monthlySalary: { type: 'number', description: 'Salário bruto mensal em reais' },
          quantity: { type: 'number', description: 'Quantidade de contratações (padrão 1)' },
          dependents: { type: 'number', description: 'Dependentes por colaborador (padrão 0)' },
        },
        required: ['role', 'monthlySalary'],
      },
    },
  },
];

type ToolArgs = Record<string, unknown>;

export async function executeTool(name: string, args: ToolArgs): Promise<unknown> {
  switch (name) {
    case 'get_headcount': {
      const employees = await listEmployees();
      const byDepartment: Record<string, number> = {};
      for (const employee of employees) {
        byDepartment[employee.department] = (byDepartment[employee.department] ?? 0) + 1;
      }
      return { total: employees.length, byDepartment };
    }

    case 'get_payroll_summary': {
      const month = String(args.month ?? '');
      const { summary } = await getPayroll(month);
      if (!summary) return { error: `Folha de ${month} não processada` };
      return summary;
    }

    case 'simulate_hiring': {
      const role = String(args.role ?? 'Não informado');
      const monthlySalary = Number(args.monthlySalary ?? 0);
      const quantity = Math.max(1, Math.floor(Number(args.quantity ?? 1)));
      const dependents = Math.max(0, Math.floor(Number(args.dependents ?? 0)));

      if (!Number.isFinite(monthlySalary) || monthlySalary <= 0) {
        return { error: 'monthlySalary inválido' };
      }

      const grossCents = Math.round(monthlySalary * 100);
      const employee: Employee = {
        id: `sim-${role}`,
        name: `Simulação — ${role}`,
        role,
        department: 'Simulação',
        grossSalary: grossCents,
        dependents,
        hiredAt: new Date().toISOString().slice(0, 10),
      };

      const item = calculatePayrollItem(employee);
      const monthlyEmployerCost = calculateEmployerCost(grossCents);

      return {
        role,
        quantity,
        monthlyEmployerCostPerPerson: monthlyEmployerCost,
        monthlyEmployerCostTotal: monthlyEmployerCost * quantity,
        annualEmployerCostTotal: monthlyEmployerCost * quantity * 12,
        breakdownPerPerson: {
          gross: item.gross,
          inss: item.inss,
          irrf: item.irrf,
          fgts: item.fgts,
          net: item.net,
        },
      };
    }

    default:
      return { error: `Ferramenta desconhecida: ${name}` };
  }
}
