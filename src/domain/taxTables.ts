/**
 * Tabelas de referência (valores em centavos).
 *
 * ATENÇÃO: os valores abaixo são de referência e servem para o exercício.
 * Tabelas de INSS/IRRF mudam com frequência. Antes de usar em produção,
 * substitua pelos valores vigentes da Receita Federal / Previdência.
 *
 * Manter as faixas em um arquivo isolado é proposital: em um sistema real
 * elas são versionadas por competência (a folha de janeiro não pode usar a
 * tabela de dezembro).
 */

export type InssBracket = {
  /** Salário até este valor (inclusive), em centavos. */
  upTo: number;
  /** Alíquota da faixa. */
  rate: number;
};

export type IrrfBracket = {
  /** Base de cálculo até este valor, em centavos. */
  upTo: number | null;
  rate: number;
  /** Parcela a deduzir, em centavos. */
  deduction: number;
};

export const INSS_CEILING = 815_741; // teto de contribuição
export const INSS_BRACKETS: InssBracket[] = [
  { upTo: 151_800, rate: 0.075 },
  { upTo: 279_388, rate: 0.09 },
  { upTo: 419_083, rate: 0.12 },
  { upTo: 815_741, rate: 0.14 },
];

export const IRRF_DEPENDENT_DEDUCTION = 18_959;
export const IRRF_BRACKETS: IrrfBracket[] = [
  { upTo: 225_920, rate: 0, deduction: 0 },
  { upTo: 282_665, rate: 0.075, deduction: 16_944 },
  { upTo: 375_105, rate: 0.15, deduction: 38_144 },
  { upTo: 466_468, rate: 0.225, deduction: 66_261 },
  { upTo: null, rate: 0.275, deduction: 89_600 },
];

/** FGTS é encargo do empregador (não desconta do líquido). */
export const FGTS_RATE = 0.08;

/**
 * Provisões mensais aproximadas: 13º (1/12) + férias com 1/3 (1/12 * 4/3).
 * Simplificação didática — não inclui encargos sobre 13º/férias nem
 * incidências específicas de convenção coletiva.
 */
export const PROVISION_RATE = (1 / 12) * (1 + 4 / 3);
