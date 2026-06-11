import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  JoinColumn,
} from 'typeorm';
import { CollateralStatus } from '../../common/enums/collateral-status.enum';
import { Borrower } from '../../borrower/entities/borrower.entity';
import { PricingOption } from './pricing-option.entity';

@Entity('loan_applications')
export class LoanApplication {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'borrower_id', type: 'uuid' })
  borrowerId: string;

  @ManyToOne(() => Borrower, (borrower) => borrower.loanApplications, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'borrower_id' })
  borrower: Borrower;

  @Column({ name: 'loan_amount', type: 'decimal', precision: 14, scale: 2 })
  loanAmount: number;

  @Column({ name: 'tenure_months', type: 'integer' })
  tenureMonths: number;

  @Column({ name: 'collateral_status', type: 'varchar', length: 10 })
  collateralStatus: CollateralStatus;

  @OneToMany(() => PricingOption, (option) => option.loanApplication)
  pricingOptions: PricingOption[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
