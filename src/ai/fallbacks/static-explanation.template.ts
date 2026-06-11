import { PricingExplanation } from '../schemas/pricing-explanation.schema';

export function buildStaticExplanationFallback(
  context: Record<string, unknown>,
): PricingExplanation {
  const finalRate = context.finalRate ?? 'N/A';
  const emi = context.emi ?? 'N/A';
  const affordabilityImpact = context.affordabilityImpact ?? 'N/A';
  const riskGrade = context.riskGrade ?? 'unknown';

  return {
    pricingRationale: `Pricing reflects the assigned risk grade (${riskGrade}) and affordability metrics. The final rate of ${finalRate}% incorporates base tier pricing, risk premium adjustments, and internal profitability margin within configured guardrails.`,
    borrowerExplanation: `Your loan is priced at ${finalRate}% with an estimated EMI of ${emi}. This reflects your credit profile and loan structure while staying within approved rate boundaries.`,
    affordabilityAssessment: `The estimated EMI represents approximately ${affordabilityImpact}% of your monthly income. Review this against your budget before proceeding.`,
  };
}
