import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RiskGrade } from '../../common/enums/risk-grade.enum';
import { RiskTierMatrix } from '../entities/risk-tier-matrix.entity';

@Injectable()
export class RiskTierMatrixRepository {
  constructor(
    @InjectRepository(RiskTierMatrix)
    private readonly repository: Repository<RiskTierMatrix>,
  ) {}

  findByCreditScoreAndGrade(
    creditScore: number,
    riskGrade: RiskGrade,
  ): Promise<RiskTierMatrix | null> {
    return this.repository
      .createQueryBuilder('tier')
      .where('tier.riskGrade = :riskGrade', { riskGrade })
      .andWhere('tier.minCreditScore <= :creditScore', { creditScore })
      .andWhere('tier.maxCreditScore >= :creditScore', { creditScore })
      .cache(true)
      .getOne();
  }

  findAll(): Promise<RiskTierMatrix[]> {
    return this.repository.find({ cache: true });
  }

  save(tier: RiskTierMatrix): Promise<RiskTierMatrix> {
    return this.repository.save(tier);
  }
}
