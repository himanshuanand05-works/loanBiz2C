import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Borrower } from '../../borrower/entities/borrower.entity';

@Entity('audit_logs')
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'borrower_id', type: 'uuid' })
  borrowerId: string;

  @ManyToOne(() => Borrower, (borrower) => borrower.auditLogs, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'borrower_id' })
  borrower: Borrower;

  @Column({ name: 'request_payload', type: 'simple-json' })
  requestPayload: Record<string, unknown>;

  @Column({ name: 'pricing_output', type: 'simple-json' })
  pricingOutput: Record<string, unknown>;

  @Column({ name: 'applied_constraints', type: 'simple-json' })
  appliedConstraints: Record<string, unknown>;

  @Column({ name: 'execution_log', type: 'text' })
  executionLog: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
