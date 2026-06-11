import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { RiskGrade } from '../../common/enums/risk-grade.enum';
import { LoanApplication } from '../../pricing-engine/entities/loan-application.entity';
import { AuditLog } from '../../audit-log/entities/audit-log.entity';

@Entity('borrowers')
export class Borrower {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'anonymized_name' })
  anonymizedName: string;

  @Column({ name: 'tax_id_hash', nullable: true })
  taxIdHash: string | null;

  @Column({ name: 'credit_score', type: 'integer' })
  creditScore: number;

  @Column({ name: 'risk_grade', type: 'varchar', length: 1 })
  riskGrade: RiskGrade;

  @Column({ type: 'decimal', precision: 14, scale: 2 })
  income: number;

  @Column({ type: 'decimal', precision: 5, scale: 2 })
  dti: number;

  @OneToMany(() => LoanApplication, (application) => application.borrower)
  loanApplications: LoanApplication[];

  @OneToMany(() => AuditLog, (log) => log.borrower)
  auditLogs: AuditLog[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
