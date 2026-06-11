import { Injectable, NotFoundException } from '@nestjs/common';
import { CollateralStatus } from '../../common/enums/collateral-status.enum';
import { RiskGrade } from '../../common/enums/risk-grade.enum';
import { RiskTierMatrixRepository } from '../repositories/risk-tier-matrix.repository';
import {
  PRICING_CONFIG,
  PricingCalculationInput,
  PricingCalculationResult,
} from '../interfaces/pricing.interfaces';

@Injectable()
export class PricingCalculatorService {
  constructor(
    private readonly riskTierMatrixRepository: RiskTierMatrixRepository,
  ) {}

  async calculate(
    input: PricingCalculationInput,
  ): Promise<PricingCalculationResult> {
    const tier = await this.riskTierMatrixRepository.findByCreditScoreAndGrade(
      input.creditScore,
      input.riskGrade as RiskGrade,
    );

    if (!tier) {
      throw new NotFoundException(
        'No risk tier found for credit score and risk grade combination',
      );
    }

    const baseRate = Number(tier.baseRate);
    const riskPremium = this.calculateRiskPremium(input);
    const profitabilityMargin = PRICING_CONFIG.profitabilityMargin;
    const rawRate = baseRate + riskPremium + profitabilityMargin;
    const minRate = PRICING_CONFIG.minRate;
    const maxRate = PRICING_CONFIG.maxRate;
    const finalRate = this.clamp(rawRate, minRate, maxRate);
    const emi = this.calculateEmi(
      input.loanAmount,
      finalRate,
      input.tenureMonths,
    );
    const affordabilityImpact = this.calculateAffordabilityImpact(
      emi,
      input.income,
    );

    const constraintsApplied: string[] = [];
    if (rawRate < minRate) {
      constraintsApplied.push(`Clamped to minimum rate ${minRate}%`);
    }
    if (rawRate > maxRate) {
      constraintsApplied.push(`Clamped to maximum rate ${maxRate}%`);
    }

    return {
      baseRate,
      riskPremium,
      profitabilityMargin,
      rawRate,
      finalRate,
      minRate,
      maxRate,
      emi,
      affordabilityImpact,
      appliedConstraints: {
        minRate,
        maxRate,
        rawRate,
        constraintsApplied,
        collateralStatus: input.collateralStatus,
        dti: input.dti,
        riskGrade: input.riskGrade,
      },
      executionLog: [
        `Base rate ${baseRate}% from tier matrix`,
        `Risk premium ${riskPremium}% (DTI ${input.dti}%, collateral ${input.collateralStatus})`,
        `Profitability margin ${profitabilityMargin}%`,
        `Raw rate ${rawRate}% -> final ${finalRate}%`,
        `EMI ${emi.toFixed(2)} over ${input.tenureMonths} months`,
        `Affordability impact ${affordabilityImpact.toFixed(2)}%`,
      ].join('; '),
    };
  }

  calculateRiskPremium(input: PricingCalculationInput): number {
    const gradePremium =
      PRICING_CONFIG.gradePremium[input.riskGrade] ??
      PRICING_CONFIG.gradePremium.C;

    let dtiPremium = 0;
    if (input.dti > 60) {
      dtiPremium = 1.5;
    } else if (input.dti > 50) {
      dtiPremium = 1.0;
    } else if (input.dti > 40) {
      dtiPremium = 0.5;
    }

    const collateralAdjustment =
      PRICING_CONFIG.collateralAdjustment[input.collateralStatus] ??
      PRICING_CONFIG.collateralAdjustment[CollateralStatus.NONE];

    return Number((gradePremium + dtiPremium + collateralAdjustment).toFixed(3));
  }

  calculateEmi(
    principal: number,
    annualRatePercent: number,
    tenureMonths: number,
  ): number {
    if (tenureMonths <= 0) {
      return 0;
    }

    const monthlyRate = annualRatePercent / 12 / 100;
    if (monthlyRate === 0) {
      return Number((principal / tenureMonths).toFixed(2));
    }

    const factor = Math.pow(1 + monthlyRate, tenureMonths);
    const emi = (principal * monthlyRate * factor) / (factor - 1);
    return Number(emi.toFixed(2));
  }

  calculateAffordabilityImpact(emi: number, annualIncome: number): number {
    const monthlyIncome = annualIncome / 12;
    if (monthlyIncome <= 0) {
      return 0;
    }
    return Number(((emi / monthlyIncome) * 100).toFixed(2));
  }

  private clamp(value: number, min: number, max: number): number {
    return Number(Math.min(Math.max(value, min), max).toFixed(3));
  }
}
