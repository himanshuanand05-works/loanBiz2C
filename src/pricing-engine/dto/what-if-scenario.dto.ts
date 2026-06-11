import {
  IsInt,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class WhatIfScenarioDto {
  @IsUUID()
  baseApplicationId: string;

  @IsOptional()
  @IsNumber()
  @Min(10000)
  @Max(10000000)
  loanAmount?: number;

  @IsOptional()
  @IsInt()
  @Min(6)
  @Max(360)
  tenureMonths?: number;
}
