import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { BorrowerModule } from '../borrower/borrower.module';
import { AiModule } from '../ai/ai.module';
import { LoanApplication } from './entities/loan-application.entity';
import { PricingOption } from './entities/pricing-option.entity';
import { RiskTierMatrix } from './entities/risk-tier-matrix.entity';
import { PricingEngineController } from './pricing-engine.controller';
import { LoanApplicationRepository } from './repositories/loan-application.repository';
import { PricingOptionRepository } from './repositories/pricing-option.repository';
import { RiskTierMatrixRepository } from './repositories/risk-tier-matrix.repository';
import { PricingCalculatorService } from './services/pricing-calculator.service';
import { PricingEngineService } from './services/pricing-engine.service';
import { PricingResponseMapper } from './services/pricing-response-mapper.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LoanApplication,
      PricingOption,
      RiskTierMatrix,
    ]),
    BorrowerModule,
    AuditLogModule,
    forwardRef(() => AiModule),
  ],
  controllers: [PricingEngineController],
  providers: [
    PricingCalculatorService,
    PricingEngineService,
    PricingResponseMapper,
    LoanApplicationRepository,
    PricingOptionRepository,
    RiskTierMatrixRepository,
  ],
  exports: [
    PricingCalculatorService,
    PricingEngineService,
    PricingResponseMapper,
    PricingOptionRepository,
    RiskTierMatrixRepository,
  ],
})
export class PricingEngineModule {}
