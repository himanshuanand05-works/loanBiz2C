import { Injectable } from '@nestjs/common';
import { AuditLogRepository } from './repositories/audit-log.repository';

@Injectable()
export class AuditLogService {
  constructor(private readonly auditLogRepository: AuditLogRepository) {}

  findAll() {
    return this.auditLogRepository.findAll();
  }

  findByBorrowerId(borrowerId: string) {
    return this.auditLogRepository.findByBorrowerId(borrowerId);
  }
}
