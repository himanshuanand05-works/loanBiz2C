import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { RiskGrade } from '../../common/enums/risk-grade.enum';

export class CreateBorrowerDto {
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  taxId?: string;

  @IsInt()
  @Min(300)
  @Max(850)
  creditScore: number;

  @IsEnum(RiskGrade)
  riskGrade: RiskGrade;

  @IsNumber()
  @Min(0)
  income: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  dti: number;
}
