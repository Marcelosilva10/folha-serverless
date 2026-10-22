import { describe, expect, it } from 'vitest';
import {
  buildPayrollSummary,
  calculateEmployerCost,
  calculateInss,
  calculateIrrf,
  calculatePayrollItem,
} from '../src/domain/payroll';
import type { Employee } from '../src/domain/types';

const employee = (overrides: Partial<Employee> = {}): Employee => ({
  id: 'emp-1',
  name: 'Ana Silva',
  role: 'Software Engineer',
  department: 'Engenharia',
  grossSalary: 500_000, // R$ 5.000,00
  dependents: 0,
  hiredAt: '2025-01-10',
  ...overrides,
});

describe('INSS', () => {
  it('aplica alíquotas progressivas por faixa', () => {
    expect(calculateInss(500_000)).toBe(50_960);
  });

  it('respeita o teto de contribuição', () => {
    expect(calculateInss(1_000_000)).toBe(95_163);
  });

  it('nunca é negativo em salário zero', () => {
    expect(calculateInss(0)).toBe(0);
  });
});

describe('IRRF', () => {
  it('isenta a faixa até o limite', () => {
    expect(calculateIrrf(200_000, 0, 0)).toBe(0);
  });

  it('desconta INSS e dependentes da base', () => {
    expect(calculateIrrf(500_000, 50_960, 0)).toBe(34_773);
    expect(calculateIrrf(500_000, 50_960, 2)).toBe(26_241);
  });
});

describe('custo para a empresa', () => {
  it('soma salário, FGTS e provisões', () => {
    expect(calculateEmployerCost(500_000)).toBe(637_222);
  });
});

describe('item de folha', () => {
  it('fecha bruto = líquido + descontos', () => {
    const item = calculatePayrollItem(employee());
    expect(item.gross).toBe(500_000);
    expect(item.inss).toBe(50_960);
    expect(item.irrf).toBe(34_773);
    expect(item.net).toBe(414_267);
    expect(item.gross).toBe(item.net + item.inss + item.irrf);
  });
});

describe('resumo', () => {
  it('agrega por departamento e soma totais', () => {
    const items = [
      calculatePayrollItem(employee()),
      calculatePayrollItem(employee({ id: 'emp-2', department: 'Produto' })),
    ];
    const summary = buildPayrollSummary('2026-10', items);

    expect(summary.employeeCount).toBe(2);
    expect(summary.totalGross).toBe(1_000_000);
    expect(summary.totalNet).toBe(828_534);
    expect(summary.totalEmployerCost).toBe(1_274_444);
    expect(summary.byDepartment.Engenharia).toEqual({
      count: 1,
      totalEmployerCost: 637_222,
    });
  });
});
