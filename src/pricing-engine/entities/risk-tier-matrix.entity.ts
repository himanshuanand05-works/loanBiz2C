import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { RiskGrade } from '../../common/enums/risk-grade.enum';

@Entity('risk_tier_matrix')
export class RiskTierMatrix {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'risk_grade', type: 'varchar', length: 1 })
  riskGrade: RiskGrade;

  @Column({ name: 'min_credit_score', type: 'integer' })
  minCreditScore: number;

  @Column({ name: 'max_credit_score', type: 'integer' })
  maxCreditScore: number;

  @Column({ name: 'base_rate', type: 'decimal', precision: 6, scale: 3 })
  baseRate: number;
}
