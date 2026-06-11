import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { AiGuardrailException } from '../../common/exceptions/ai-guardrail.exception';
import { PiiAnonymizerUtil } from '../../common/utils/pii-anonymizer.util';
import { Role } from '../../common/enums/role.enum';
import { JwtPayload } from '../../auth/interfaces/jwt-payload.interface';
import { PricingOptionRepository } from '../../pricing-engine/repositories/pricing-option.repository';
import { LlmWrapperClient } from '../clients/llm-wrapper.client';
import { buildPricingExplanationPrompt } from '../prompts/pricing-explanation.prompt';
import { AiCircuitBreakerService } from './ai-circuit-breaker.service';

@Injectable()
export class AiExplanationService {
  constructor(
    private readonly pricingOptionRepository: PricingOptionRepository,
    private readonly llmWrapperClient: LlmWrapperClient,
    private readonly circuitBreakerService: AiCircuitBreakerService,
  ) {}

  async explainPricing(pricingOptionId: string, user: JwtPayload) {
    const option =
      await this.pricingOptionRepository.findById(pricingOptionId);

    if (!option || !option.loanApplication?.borrower) {
      throw new NotFoundException('Pricing option not found');
    }

    const borrowerId = option.loanApplication.borrowerId;
    if (user.role === Role.BORROWER && user.borrowerId !== borrowerId) {
      throw new ForbiddenException('Access denied to this pricing option');
    }

    const borrower = option.loanApplication.borrower;
    const anchoredContext = PiiAnonymizerUtil.stripPiiForLlm({
      finalRate: Number(option.finalRate),
      emi: Number(option.emi),
      riskPremium: Number(option.riskPremium),
      dti: Number(borrower.dti),
      riskGrade: borrower.riskGrade,
      affordabilityImpact: Number(option.affordabilityImpact),
      tenureMonths: option.loanApplication.tenureMonths,
      loanAmount: Number(option.loanApplication.loanAmount),
      collateralStatus: option.loanApplication.collateralStatus,
    });

    const prompt = buildPricingExplanationPrompt(anchoredContext);

    try {
      const rawResponse = await this.llmWrapperClient.query(
        prompt,
        randomUUID(),
      );
      const result = this.circuitBreakerService.validateResponse(
        rawResponse,
        anchoredContext,
      );

      return {
        pricingOptionId,
        source: 'llm',
        ...result.explanation,
        usedFallback: false,
      };
    } catch (error) {
      if (error instanceof AiGuardrailException) {
        const fallback = this.circuitBreakerService.getFallback(
          anchoredContext,
        );
        return {
          pricingOptionId,
          source: 'static-fallback',
          ...fallback.explanation,
          usedFallback: true,
          guardrailMessage: error.message,
        };
      }
      throw error;
    }
  }
}
