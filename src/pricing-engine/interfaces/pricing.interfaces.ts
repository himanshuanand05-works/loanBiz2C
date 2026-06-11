export interface PricingCalculationInput {
  creditScore: number;
  riskGrade: string;
  income: number;
  dti: number;
  loanAmount: number;
  tenureMonths: number;
  collateralStatus: string;
}

export interface PricingCalculationResult {
  baseRate: number;
  riskPremium: number;
  profitabilityMargin: number;
  rawRate: number;
  finalRate: number;
  minRate: number;
  maxRate: number;
  emi: number;
  affordabilityImpact: number;
  appliedConstraints: Record<string, unknown>;
  executionLog: string;
}

export const PRICING_CONFIG = {
  profitabilityMargin: 1.25,
  minRate: 7.0,
  maxRate: 24.0,
  gradePremium: {
    A: 0.5,
    B: 1.0,
    C: 1.5,
    D: 2.5,
    E: 4.0,
  } as Record<string, number>,
  collateralAdjustment: {
    NONE: 0,
    PARTIAL: -0.35,
    FULL: -0.75,
  } as Record<string, number>,
};
