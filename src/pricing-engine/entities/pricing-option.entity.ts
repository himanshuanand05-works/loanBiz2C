import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { LoanApplication } from './loan-application.entity';

@Entity('pricing_options')
export class PricingOption {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'loan_application_id', type: 'uuid' })
  loanApplicationId: string;

  @ManyToOne(
    () => LoanApplication,
    (application) => application.pricingOptions,
    { onDelete: 'CASCADE' },
  )
  @JoinColumn({ name: 'loan_application_id' })
  loanApplication: LoanApplication;

  @Column({ name: 'base_rate', type: 'decimal', precision: 6, scale: 3 })
  baseRate: number;

  @Column({ name: 'risk_premium', type: 'decimal', precision: 6, scale: 3 })
  riskPremium: number;

  @Column({
    name: 'profitability_margin',
    type: 'decimal',
    precision: 6,
    scale: 3,
  })
  profitabilityMargin: number;

  @Column({ name: 'final_rate', type: 'decimal', precision: 6, scale: 3 })
  finalRate: number;

  @Column({ name: 'min_rate', type: 'decimal', precision: 6, scale: 3 })
  minRate: number;

  @Column({ name: 'max_rate', type: 'decimal', precision: 6, scale: 3 })
  maxRate: number;

  @Column({ type: 'decimal', precision: 14, scale: 2 })
  emi: number;

  @Column({
    name: 'affordability_impact',
    type: 'decimal',
    precision: 6,
    scale: 2,
  })
  affordabilityImpact: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
