import type { Employee, PayrollItem, PayrollSummary } from './types';
import {
  FGTS_RATE,
  INSS_BRACKETS,
  INSS_CEILING,
  IRRF_BRACKETS,
  IRRF_DEPENDENT_DEDUCTION,
  PROVISION_RATE,
} from './taxTables';

const round = (value: number): number => Math.round(value);

/**
 * INSS progressivo: cada faixa incide apenas sobre a parcela do salário
 * que está dentro dela, respeitando o teto.
 */
export function calculateInss(gross: number): number {
  const base = Math.min(gross, INSS_CEILING);
  let total = 0;
  let previousCeiling = 0;

  for (const bracket of INSS_BRACKETS) {
    const taxable = Math.min(base, bracket.upTo) - previousCeiling;
    if (taxable <= 0) break;
    total += taxable * bracket.rate;
    previousCeiling = bracket.upTo;
  }

  return round(total);
}

/**
 * IRRF progressivo sobre (bruto - INSS - dependentes), com parcela a deduzir.
 */
export function calculateIrrf(gross: number, inss: number, dependents: number): number {
  const base = Math.max(0, gross - inss - dependents * IRRF_DEPENDENT_DEDUCTION);
  if (base === 0) return 0;

  for (const bracket of IRRF_BRACKETS) {
    if (bracket.upTo === null || base <= bracket.upTo) {
      return Math.max(0, round(base * bracket.rate - bracket.deduction));
    }
  }

  return 0;
}

/** Custo total do colaborador para a empresa no mês. */
export function calculateEmployerCost(gross: number): number {
  const fgts = round(gross * FGTS_RATE);
  const provisions = round(gross * PROVISION_RATE);
  return gross + fgts + provisions;
}

export function calculatePayrollItem(employee: Employee): PayrollItem {
  const gross = employee.grossSalary;
  const inss = calculateInss(gross);
  const irrf = calculateIrrf(gross, inss, employee.dependents);
  const fgts = round(gross * FGTS_RATE);
  const net = gross - inss - irrf;
  const employerCost = calculateEmployerCost(gross);

  return {
    employeeId: employee.id,
    name: employee.name,
    department: employee.department,
    gross,
    inss,
    irrf,
    fgts,
    net,
    employerCost,
  };
}

export function buildPayrollSummary(month: string, items: PayrollItem[]): PayrollSummary {
  const byDepartment: PayrollSummary['byDepartment'] = {};

  for (const item of items) {
    const current = byDepartment[item.department] ?? { count: 0, totalEmployerCost: 0 };
    current.count += 1;
    current.totalEmployerCost += item.employerCost;
    byDepartment[item.department] = current;
  }

  const totalGross = items.reduce((sum, item) => sum + item.gross, 0);
  const totalNet = items.reduce((sum, item) => sum + item.net, 0);
  const totalEmployerCost = items.reduce((sum, item) => sum + item.employerCost, 0);

  return {
    month,
    processedAt: new Date().toISOString(),
    employeeCount: items.length,
    totalGross,
    totalDiscounts: totalGross - totalNet,
    totalNet,
    totalCharges: totalEmployerCost - totalGross,
    totalEmployerCost,
    byDepartment,
  };
}
