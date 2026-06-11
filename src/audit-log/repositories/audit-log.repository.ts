import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { AuditLog } from '../entities/audit-log.entity';

@Injectable()
export class AuditLogRepository {
  constructor(
    @InjectRepository(AuditLog)
    private readonly repository: Repository<AuditLog>,
  ) {}

  create(data: Partial<AuditLog>): AuditLog {
    return this.repository.create(data);
  }

  save(log: AuditLog, manager?: EntityManager): Promise<AuditLog> {
    const repo = manager ? manager.getRepository(AuditLog) : this.repository;
    return repo.save(log);
  }

  findAll(): Promise<AuditLog[]> {
    return this.repository
      .createQueryBuilder('log')
      .leftJoinAndSelect('log.borrower', 'borrower')
      .orderBy('log.createdAt', 'DESC')
      .getMany();
  }

  findByBorrowerId(borrowerId: string): Promise<AuditLog[]> {
    return this.repository
      .createQueryBuilder('log')
      .leftJoinAndSelect('log.borrower', 'borrower')
      .where('log.borrowerId = :borrowerId', { borrowerId })
      .orderBy('log.createdAt', 'DESC')
      .getMany();
  }
}
