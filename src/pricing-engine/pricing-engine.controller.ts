import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Body,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PricingRolesGuard } from '../common/guards/pricing-roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { CalculatePricingDto } from './dto/calculate-pricing.dto';
import { WhatIfScenarioDto } from './dto/what-if-scenario.dto';
import { PricingEngineService } from './services/pricing-engine.service';
import { AiExplanationService } from '../ai/services/ai-explanation.service';

@Controller('pricing')
@UseGuards(JwtAuthGuard, PricingRolesGuard)
export class PricingEngineController {
  constructor(
    private readonly pricingEngineService: PricingEngineService,
    private readonly aiExplanationService: AiExplanationService,
  ) {}

  @Post('calculate')
  @Roles(Role.BORROWER, Role.ANALYST, Role.ADMIN)
  calculate(
    @Body() dto: CalculatePricingDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.pricingEngineService.calculatePricing(dto, user);
  }

  @Post('what-if')
  @Roles(Role.BORROWER, Role.ANALYST, Role.ADMIN)
  whatIf(@Body() dto: WhatIfScenarioDto, @CurrentUser() user: JwtPayload) {
    return this.pricingEngineService.runWhatIf(dto, user);
  }

  @Get(':id')
  @Roles(Role.BORROWER, Role.ANALYST, Role.ADMIN)
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.pricingEngineService.getPricingById(id, user);
  }

  @Post(':id/explain')
  @Roles(Role.BORROWER, Role.ANALYST, Role.ADMIN)
  explain(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.aiExplanationService.explainPricing(id, user);
  }
}
