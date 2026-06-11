import { IsEnum, IsInt, IsNumber, IsUUID, Max, Min } from 'class-validator';
import { CollateralStatus } from '../../common/enums/collateral-status.enum';

export class CreateLoanApplicationDto {
  @IsUUID()
  borrowerId: string;

  @IsNumber()
  @Min(10000)
  @Max(10000000)
  loanAmount: number;

  @IsInt()
  @Min(6)
  @Max(360)
  tenureMonths: number;

  @IsEnum(CollateralStatus)
  collateralStatus: CollateralStatus;
}

export class CalculatePricingDto extends CreateLoanApplicationDto {}
