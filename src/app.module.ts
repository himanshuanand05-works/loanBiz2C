import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { DatabaseSeedService } from './database/database-seed.service';
import { AuthModule } from './auth/auth.module';
import { BorrowerModule } from './borrower/borrower.module';
import { PricingEngineModule } from './pricing-engine/pricing-engine.module';
import { AuditLogModule } from './audit-log/audit-log.module';
import { AiModule } from './ai/ai.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RiskTierMatrix } from './pricing-engine/entities/risk-tier-matrix.entity';
import { RiskTierMatrixRepository } from './pricing-engine/repositories/risk-tier-matrix.repository';
import { UserRepository } from './auth/repositories/user.repository';
import { User } from './auth/entities/user.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    TypeOrmModule.forFeature([RiskTierMatrix, User]),
    AuthModule,
    BorrowerModule,
    PricingEngineModule,
    AuditLogModule,
    AiModule,
  ],
  providers: [DatabaseSeedService, RiskTierMatrixRepository, UserRepository],
})
export class AppModule {}
