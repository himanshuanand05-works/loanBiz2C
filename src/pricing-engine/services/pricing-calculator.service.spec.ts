import { Test, TestingModule } from '@nestjs/testing';
import { CollateralStatus } from '../../common/enums/collateral-status.enum';
import { RiskGrade } from '../../common/enums/risk-grade.enum';
import { RiskTierMatrixRepository } from '../repositories/risk-tier-matrix.repository';
import { PricingCalculatorService } from './pricing-calculator.service';

describe('PricingCalculatorService', () => {
  let service: PricingCalculatorService;
  let riskTierMatrixRepository: jest.Mocked<RiskTierMatrixRepository>;

  beforeEach(async () => {
    riskTierMatrixRepository = {
      findByCreditScoreAndGrade: jest.fn(),
      findAll: jest.fn(),
      save: jest.fn(),
    } as unknown as jest.Mocked<RiskTierMatrixRepository>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PricingCalculatorService,
        {
          provide: RiskTierMatrixRepository,
          useValue: riskTierMatrixRepository,
        },
      ],
    }).compile();

    service = module.get(PricingCalculatorService);
  });

  it('calculates EMI using standard amortization formula', () => {
    const emi = service.calculateEmi(500000, 12, 60);
    expect(emi).toBeGreaterThan(11000);
    expect(emi).toBeLessThan(11200);
  });

  it('clamps final rate to configured guardrails', async () => {
    riskTierMatrixRepository.findByCreditScoreAndGrade.mockResolvedValue({
      baseRate: 20,
    } as never);

    const result = await service.calculate({
      creditScore: 580,
      riskGrade: RiskGrade.E,
      income: 600000,
      dti: 65,
      loanAmount: 1000000,
      tenureMonths: 120,
      collateralStatus: CollateralStatus.NONE,
    });

    expect(result.finalRate).toBeLessThanOrEqual(24);
    expect(result.appliedConstraints.constraintsApplied).toEqual(
      expect.arrayContaining([expect.stringContaining('maximum rate')]),
    );
  });

  it('reduces risk premium when full collateral is provided', async () => {
    riskTierMatrixRepository.findByCreditScoreAndGrade.mockResolvedValue({
      baseRate: 11,
    } as never);

    const withoutCollateral = await service.calculate({
      creditScore: 680,
      riskGrade: RiskGrade.C,
      income: 900000,
      dti: 35,
      loanAmount: 500000,
      tenureMonths: 48,
      collateralStatus: CollateralStatus.NONE,
    });

    const withCollateral = await service.calculate({
      creditScore: 680,
      riskGrade: RiskGrade.C,
      income: 900000,
      dti: 35,
      loanAmount: 500000,
      tenureMonths: 48,
      collateralStatus: CollateralStatus.FULL,
    });

    expect(withCollateral.riskPremium).toBeLessThan(withoutCollateral.riskPremium);
    expect(withCollateral.finalRate).toBeLessThan(withoutCollateral.finalRate);
  });
});
