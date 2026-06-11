export const PRICING_EXPLANATION_SYSTEM_PROMPT = `You are an explanation utility. You must never modify or hallucinate the financial outputs, interest rates, or EMIs provided to you. Base your narrative strictly on the provided risk metadata.

Return ONLY valid JSON with exactly these keys:
- pricingRationale
- borrowerExplanation
- affordabilityAssessment

Do not include rate values different from the anchored inputs. Do not claim guaranteed approval or regulatory certification.`;

export function buildPricingExplanationPrompt(
  anchoredContext: Record<string, unknown>,
): string {
  return `${PRICING_EXPLANATION_SYSTEM_PROMPT}

Anchored financial context (immutable — do not recalculate):
${JSON.stringify(anchoredContext, null, 2)}`;
}
