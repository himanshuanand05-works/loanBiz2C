import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Role } from '../../common/enums/role.enum';
import { JwtPayload } from '../../auth/interfaces/jwt-payload.interface';
import { AuditLogRepository } from '../../audit-log/repositories/audit-log.repository';
import { BorrowerRepository } from '../../borrower/repositories/borrower.repository';
import { CalculatePricingDto } from '../dto/calculate-pricing.dto';
import { WhatIfScenarioDto } from '../dto/what-if-scenario.dto';
import { LoanApplicationRepository } from '../repositories/loan-application.repository';
import { PricingOptionRepository } from '../repositories/pricing-option.repository';
import { PricingCalculatorService } from './pricing-calculator.service';
import { PricingResponseMapper } from './pricing-response-mapper.service';

@Injectable()
export class PricingEngineService {
  constructor(
    private readonly borrowerRepository: BorrowerRepository,
    private readonly loanApplicationRepository: LoanApplicationRepository,
    private readonly pricingOptionRepository: PricingOptionRepository,
    private readonly auditLogRepository: AuditLogRepository,
    private readonly pricingCalculatorService: PricingCalculatorService,
    private readonly pricingResponseMapper: PricingResponseMapper,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  async calculatePricing(dto: CalculatePricingDto, user: JwtPayload) {
    this.assertBorrowerAccess(dto.borrowerId, user);

    const borrower = await this.borrowerRepository.findById(dto.borrowerId);
    if (!borrower) {
      throw new NotFoundException('Borrower not found');
    }

    const calculation = await this.pricingCalculatorService.calculate({
      creditScore: borrower.creditScore,
      riskGrade: borrower.riskGrade,
      income: Number(borrower.income),
      dti: Number(borrower.dti),
      loanAmount: dto.loanAmount,
      tenureMonths: dto.tenureMonths,
      collateralStatus: dto.collateralStatus,
    });

    const result = await this.dataSource.transaction(async (manager) => {
      const application = this.loanApplicationRepository.create({
        borrowerId: dto.borrowerId,
        loanAmount: dto.loanAmount,
        tenureMonths: dto.tenureMonths,
        collateralStatus: dto.collateralStatus,
      });
      const savedApplication = await this.loanApplicationRepository.save(
        application,
        manager,
      );

      const pricingOption = this.pricingOptionRepository.create({
        loanApplicationId: savedApplication.id,
        baseRate: calculation.baseRate,
        riskPremium: calculation.riskPremium,
        profitabilityMargin: calculation.profitabilityMargin,
        finalRate: calculation.finalRate,
        minRate: calculation.minRate,
        maxRate: calculation.maxRate,
        emi: calculation.emi,
        affordabilityImpact: calculation.affordabilityImpact,
      });
      const savedOption = await this.pricingOptionRepository.save(
        pricingOption,
        manager,
      );

      const auditLog = this.auditLogRepository.create({
        borrowerId: dto.borrowerId,
        requestPayload: { ...dto },
        pricingOutput: {
          pricingOptionId: savedOption.id,
          finalRate: calculation.finalRate,
          emi: calculation.emi,
          affordabilityImpact: calculation.affordabilityImpact,
        },
        appliedConstraints: calculation.appliedConstraints,
        executionLog: calculation.executionLog,
      });
      await this.auditLogRepository.save(auditLog, manager);

      return { savedApplication, savedOption };
    });

    return this.pricingResponseMapper.mapPricingOption(
      result.savedOption,
      result.savedApplication,
      user.role,
    );
  }

  async getPricingById(id: string, user: JwtPayload) {
    const option = await this.pricingOptionRepository.findById(id);
    if (!option || !option.loanApplication) {
      throw new NotFoundException('Pricing option not found');
    }

    this.assertBorrowerAccess(option.loanApplication.borrowerId, user);

    return this.pricingResponseMapper.mapPricingOption(
      option,
      option.loanApplication,
      user.role,
    );
  }

  async runWhatIf(dto: WhatIfScenarioDto, user: JwtPayload) {
    const baseApplication = await this.loanApplicationRepository.findById(
      dto.baseApplicationId,
    );

    if (!baseApplication || !baseApplication.borrower) {
      throw new NotFoundException('Base loan application not found');
    }

    this.assertBorrowerAccess(baseApplication.borrowerId, user);

    const latestOption =
      await this.pricingOptionRepository.findLatestByApplicationId(
        baseApplication.id,
      );

    const borrower = baseApplication.borrower;
    const scenarioLoanAmount = dto.loanAmount ?? Number(baseApplication.loanAmount);
    const scenarioTenure =
      dto.tenureMonths ?? baseApplication.tenureMonths;

    const originalInput = {
      creditScore: borrower.creditScore,
      riskGrade: borrower.riskGrade,
      income: Number(borrower.income),
      dti: Number(borrower.dti),
      loanAmount: Number(baseApplication.loanAmount),
      tenureMonths: baseApplication.tenureMonths,
      collateralStatus: baseApplication.collateralStatus,
    };

    const scenarioInput = {
      ...originalInput,
      loanAmount: scenarioLoanAmount,
      tenureMonths: scenarioTenure,
    };

    const originalCalculation =
      latestOption != null
        ? {
            baseRate: Number(latestOption.baseRate),
            riskPremium: Number(latestOption.riskPremium),
            profitabilityMargin: Number(latestOption.profitabilityMargin),
            rawRate:
              Number(latestOption.baseRate) +
              Number(latestOption.riskPremium) +
              Number(latestOption.profitabilityMargin),
            finalRate: Number(latestOption.finalRate),
            minRate: Number(latestOption.minRate),
            maxRate: Number(latestOption.maxRate),
            emi: Number(latestOption.emi),
            affordabilityImpact: Number(latestOption.affordabilityImpact),
            appliedConstraints: {},
            executionLog: 'Persisted pricing option',
          }
        : await this.pricingCalculatorService.calculate(originalInput);

    const scenarioCalculation =
      await this.pricingCalculatorService.calculate(scenarioInput);

    return this.pricingResponseMapper.mapWhatIfComparison(
      originalCalculation,
      scenarioCalculation,
      user.role,
    );
  }

  private assertBorrowerAccess(borrowerId: string, user: JwtPayload): void {
    if (user.role === Role.BORROWER && user.borrowerId !== borrowerId) {
      throw new ForbiddenException('Access denied to this borrower profile');
    }
  }
}
