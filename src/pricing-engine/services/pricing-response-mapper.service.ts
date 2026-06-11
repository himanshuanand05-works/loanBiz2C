import { Injectable } from '@nestjs/common';
import { Role } from '../../common/enums/role.enum';
import { PricingOption } from '../entities/pricing-option.entity';
import { LoanApplication } from '../entities/loan-application.entity';
import { PricingCalculationResult } from '../interfaces/pricing.interfaces';

@Injectable()
export class PricingResponseMapper {
  mapPricingOption(
    option: PricingOption,
    application: LoanApplication,
    role: Role,
  ) {
    const base = {
      id: option.id,
      loanApplicationId: option.loanApplicationId,
      finalRate: Number(option.finalRate),
      emi: Number(option.emi),
      loanAmount: Number(application.loanAmount),
      tenureMonths: application.tenureMonths,
      collateralStatus: application.collateralStatus,
    };

    if (role === Role.BORROWER) {
      return base;
    }

    return {
      ...base,
      baseRate: Number(option.baseRate),
      riskPremium: Number(option.riskPremium),
      profitabilityMargin: Number(option.profitabilityMargin),
      minRate: Number(option.minRate),
      maxRate: Number(option.maxRate),
      affordabilityImpact: Number(option.affordabilityImpact),
      borrowerId: application.borrowerId,
    };
  }

  mapWhatIfComparison(
    original: PricingCalculationResult,
    scenario: PricingCalculationResult,
    role: Role,
  ) {
    const originalView =
      role === Role.BORROWER
        ? {
            finalRate: original.finalRate,
            emi: original.emi,
          }
        : original;

    const scenarioView =
      role === Role.BORROWER
        ? {
            finalRate: scenario.finalRate,
            emi: scenario.emi,
          }
        : scenario;

    return {
      original: originalView,
      scenario: scenarioView,
      delta: {
        finalRate: Number((scenario.finalRate - original.finalRate).toFixed(3)),
        emi: Number((scenario.emi - original.emi).toFixed(2)),
        affordabilityImpact: Number(
          (scenario.affordabilityImpact - original.affordabilityImpact).toFixed(
            2,
          ),
        ),
      },
    };
  }
}
