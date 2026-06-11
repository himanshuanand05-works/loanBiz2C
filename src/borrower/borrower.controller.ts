import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PricingRolesGuard } from '../common/guards/pricing-roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { CreateBorrowerDto } from './dto/create-borrower.dto';
import { BorrowerService } from './borrower.service';

@Controller('borrowers')
@UseGuards(JwtAuthGuard, PricingRolesGuard)
export class BorrowerController {
  constructor(private readonly borrowerService: BorrowerService) {}

  @Post()
  @Roles(Role.ANALYST, Role.ADMIN)
  create(@Body() dto: CreateBorrowerDto) {
    return this.borrowerService.create(dto);
  }

  @Get(':id')
  @Roles(Role.BORROWER, Role.ANALYST, Role.ADMIN)
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.borrowerService.findById(id, user);
  }

  @Get(':id/applications')
  @Roles(Role.BORROWER, Role.ANALYST, Role.ADMIN)
  findApplications(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.borrowerService.findApplications(id, user);
  }
}
