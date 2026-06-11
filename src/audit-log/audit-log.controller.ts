import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PricingRolesGuard } from '../common/guards/pricing-roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { AuditLogService } from './audit-log.service';

@Controller('audit-logs')
@UseGuards(JwtAuthGuard, PricingRolesGuard)
export class AuditLogController {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Get()
  @Roles(Role.ANALYST, Role.ADMIN)
  findAll() {
    return this.auditLogService.findAll();
  }

  @Get('borrower/:borrowerId')
  @Roles(Role.ANALYST, Role.ADMIN)
  findByBorrower(@Param('borrowerId', ParseUUIDPipe) borrowerId: string) {
    return this.auditLogService.findByBorrowerId(borrowerId);
  }
}
