import { Injectable } from '@nestjs/common';
import { AiGuardrailException } from '../../common/exceptions/ai-guardrail.exception';
import {
  pricingExplanationSchema,
  PricingExplanation,
} from '../schemas/pricing-explanation.schema';
import { buildStaticExplanationFallback } from '../fallbacks/static-explanation.template';

const HALLUCINATION_PHRASES = [
  'guaranteed approval',
  'regulatory certified',
  'regulatory certification',
  'baseRate',
  'riskPremium',
  'profitabilityMargin',
  'taxIdHash',
  'anonymizedName',
];

export interface CircuitBreakerResult {
  explanation: PricingExplanation;
  usedFallback: boolean;
  guardrailTriggered: boolean;
}

@Injectable()
export class AiCircuitBreakerService {
  validateResponse(
    rawResponse: string,
    anchoredContext: Record<string, unknown>,
  ): CircuitBreakerResult {
    let parsed: unknown;
    try {
      parsed = this.parseJson(rawResponse);
    } catch {
      return this.tripBreaker('AI response was not valid JSON', anchoredContext);
    }

    const schemaResult = pricingExplanationSchema.safeParse(parsed);
    if (!schemaResult.success) {
      return this.tripBreaker(
        'AI response failed schema validation',
        anchoredContext,
      );
    }

    const explanation = schemaResult.data;
    const combinedText = Object.values(explanation).join(' ').toLowerCase();

    for (const phrase of HALLUCINATION_PHRASES) {
      if (combinedText.includes(phrase.toLowerCase())) {
        return this.tripBreaker(
          `AI response contained blocked phrase: ${phrase}`,
          anchoredContext,
        );
      }
    }

    if (
      this.containsConflictingRate(explanation, anchoredContext) ||
      this.containsConflictingEmi(explanation, anchoredContext)
    ) {
      return this.tripBreaker(
        'AI response contained rates or EMIs not matching anchored inputs',
        anchoredContext,
      );
    }

    return {
      explanation,
      usedFallback: false,
      guardrailTriggered: false,
    };
  }

  private parseJson(raw: string): unknown {
    const trimmed = raw.trim();
    try {
      return JSON.parse(trimmed);
    } catch {
      const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      throw new Error('Invalid JSON');
    }
  }

  private containsConflictingRate(
    explanation: PricingExplanation,
    context: Record<string, unknown>,
  ): boolean {
    const anchoredRate = Number(context.finalRate);
    if (Number.isNaN(anchoredRate)) {
      return false;
    }

    const text = Object.values(explanation).join(' ');
    const ratePattern = /(\d+(?:\.\d+)?)\s*%/g;
    let match: RegExpExecArray | null;
    while ((match = ratePattern.exec(text)) !== null) {
      const mentionedRate = Number(match[1]);
      if (Math.abs(mentionedRate - anchoredRate) > 0.05) {
        return true;
      }
    }
    return false;
  }

  private containsConflictingEmi(
    explanation: PricingExplanation,
    context: Record<string, unknown>,
  ): boolean {
    const anchoredEmi = Number(context.emi);
    if (Number.isNaN(anchoredEmi)) {
      return false;
    }

    const text = Object.values(explanation).join(' ');
    const emiPattern = /(?:emi|installment)[^\d]{0,20}(\d+(?:\.\d+)?)/gi;
    let match: RegExpExecArray | null;
    while ((match = emiPattern.exec(text)) !== null) {
      const mentionedEmi = Number(match[1]);
      if (Math.abs(mentionedEmi - anchoredEmi) > 1) {
        return true;
      }
    }
    return false;
  }

  private tripBreaker(
    reason: string,
    context: Record<string, unknown>,
  ): CircuitBreakerResult {
    throw new AiGuardrailException(reason, true);
  }

  getFallback(context: Record<string, unknown>): CircuitBreakerResult {
    return {
      explanation: buildStaticExplanationFallback(context),
      usedFallback: true,
      guardrailTriggered: true,
    };
  }
}
