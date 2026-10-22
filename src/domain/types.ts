/**
 * Tipos de domínio.
 *
 * Regra do projeto: dinheiro SEMPRE em centavos (inteiro).
 * Isso evita erro de ponto flutuante em cálculo de folha — um clássico
 * que aparece em toda entrevista de fintech/folha.
 */

export type Employee = {
  id: string;
  name: string;
  role: string;
  department: string;
  /** Salário bruto mensal em centavos. */
  grossSalary: number;
  dependents: number;
  hiredAt: string; // ISO date
};

export type PayrollItem = {
  employeeId: string;
  name: string;
  department: string;
  gross: number;
  inss: number;
  irrf: number;
  fgts: number;
  net: number;
  employerCost: number;
};

export type DepartmentSummary = {
  count: number;
  totalEmployerCost: number;
};

export type PayrollSummary = {
  month: string; // yyyy-mm
  processedAt: string;
  employeeCount: number;
  totalGross: number;
  totalDiscounts: number;
  totalNet: number;
  totalCharges: number;
  totalEmployerCost: number;
  byDepartment: Record<string, DepartmentSummary>;
};
