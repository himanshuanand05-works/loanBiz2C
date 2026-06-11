import { AiCircuitBreakerService } from './ai-circuit-breaker.service';

describe('AiCircuitBreakerService', () => {
  let service: AiCircuitBreakerService;

  beforeEach(() => {
    service = new AiCircuitBreakerService();
  });

  const anchoredContext = {
    finalRate: 12.5,
    emi: 15000,
    riskGrade: 'B',
    affordabilityImpact: 28,
  };

  it('accepts valid structured responses', () => {
    const result = service.validateResponse(
      JSON.stringify({
        pricingRationale:
          'The pricing reflects grade B risk and affordability metrics within guardrails.',
        borrowerExplanation:
          'Your loan is priced at 12.5% with an EMI aligned to your profile.',
        affordabilityAssessment:
          'The EMI remains within a manageable share of monthly income.',
      }),
      anchoredContext,
    );

    expect(result.guardrailTriggered).toBe(false);
    expect(result.explanation.pricingRationale).toContain('grade B');
  });

  it('trips on hallucinated guarantee phrases', () => {
    expect(() =>
      service.validateResponse(
        JSON.stringify({
          pricingRationale: 'This offer comes with guaranteed approval today.',
          borrowerExplanation:
            'Your loan is priced at 12.5% with an EMI aligned to your profile.',
          affordabilityAssessment:
            'The EMI remains within a manageable share of monthly income.',
        }),
        anchoredContext,
      ),
    ).toThrow('blocked phrase');
  });

  it('returns static fallback helper output', () => {
    const fallback = service.getFallback(anchoredContext);
    expect(fallback.usedFallback).toBe(true);
    expect(fallback.explanation.borrowerExplanation).toContain('12.5%');
  });
});
