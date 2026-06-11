import { Injectable, OnModuleInit } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Role } from '../common/enums/role.enum';
import { RiskGrade } from '../common/enums/risk-grade.enum';
import { UserRepository } from '../auth/repositories/user.repository';
import { RiskTierMatrixRepository } from '../pricing-engine/repositories/risk-tier-matrix.repository';
import { RiskTierMatrix } from '../pricing-engine/entities/risk-tier-matrix.entity';

@Injectable()
export class DatabaseSeedService implements OnModuleInit {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly riskTierMatrixRepository: RiskTierMatrixRepository,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.seedRiskTierMatrix();
    await this.seedDemoUsers();
  }

  private async seedRiskTierMatrix(): Promise<void> {
    const existing = await this.riskTierMatrixRepository.findAll();
    if (existing.length > 0) {
      return;
    }

    const tiers: Partial<RiskTierMatrix>[] = [
      { riskGrade: RiskGrade.A, minCreditScore: 750, maxCreditScore: 850, baseRate: 8.0 },
      { riskGrade: RiskGrade.B, minCreditScore: 700, maxCreditScore: 749, baseRate: 9.5 },
      { riskGrade: RiskGrade.C, minCreditScore: 650, maxCreditScore: 699, baseRate: 11.0 },
      { riskGrade: RiskGrade.D, minCreditScore: 600, maxCreditScore: 649, baseRate: 13.5 },
      { riskGrade: RiskGrade.E, minCreditScore: 300, maxCreditScore: 599, baseRate: 16.0 },
    ];

    for (const tier of tiers) {
      await this.riskTierMatrixRepository.save(
        Object.assign(new RiskTierMatrix(), tier),
      );
    }
  }

  private async seedDemoUsers(): Promise<void> {
    const demoUsers: Array<{ email: string; password: string; role: Role }> = [
      { email: 'analyst@demo.com', password: 'password', role: Role.ANALYST },
      { email: 'admin@demo.com', password: 'password', role: Role.ADMIN },
    ];

    for (const demo of demoUsers) {
      const existing = await this.userRepository.findByEmail(demo.email);
      if (existing) {
        continue;
      }
      const user = this.userRepository.create({
        email: demo.email,
        passwordHash: await bcrypt.hash(demo.password, 10),
        role: demo.role,
      });
      await this.userRepository.save(user);
    }
  }
}
