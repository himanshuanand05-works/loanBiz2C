import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PiiAnonymizerUtil } from '../common/utils/pii-anonymizer.util';
import { Role } from '../common/enums/role.enum';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { CreateBorrowerDto } from './dto/create-borrower.dto';
import { BorrowerRepository } from './repositories/borrower.repository';

@Injectable()
export class BorrowerService {
  constructor(private readonly borrowerRepository: BorrowerRepository) {}

  async create(dto: CreateBorrowerDto) {
    const borrower = this.borrowerRepository.create({
      anonymizedName: PiiAnonymizerUtil.anonymizeName(dto.name),
      taxIdHash: dto.taxId
        ? PiiAnonymizerUtil.hashTaxIdSync(dto.taxId)
        : null,
      creditScore: dto.creditScore,
      riskGrade: dto.riskGrade,
      income: dto.income,
      dti: dto.dti,
    });

    const saved = await this.borrowerRepository.save(borrower);
    return this.toResponse(saved, Role.ANALYST);
  }

  async findById(id: string, user: JwtPayload) {
    const borrower = await this.resolveBorrowerAccess(id, user);
    return this.toResponse(borrower, user.role);
  }

  async findApplications(id: string, user: JwtPayload) {
    const borrower =
      await this.borrowerRepository.findByIdWithApplications(id);

    if (!borrower) {
      throw new NotFoundException('Borrower not found');
    }

    this.assertBorrowerScope(borrower.id, user);

    return {
      id: borrower.id,
      anonymizedName: borrower.anonymizedName,
      applications: borrower.loanApplications.map((app) => ({
        id: app.id,
        loanAmount: Number(app.loanAmount),
        tenureMonths: app.tenureMonths,
        collateralStatus: app.collateralStatus,
        pricingOptions: app.pricingOptions.map((option) => ({
          id: option.id,
          finalRate: Number(option.finalRate),
          emi: Number(option.emi),
        })),
      })),
    };
  }

  private async resolveBorrowerAccess(id: string, user: JwtPayload) {
    if (user.role === Role.BORROWER) {
      if (!user.borrowerId || user.borrowerId !== id) {
        throw new ForbiddenException('Access denied to this borrower profile');
      }
      const borrower = await this.borrowerRepository.findById(id);
      if (!borrower) {
        throw new NotFoundException('Borrower not found');
      }
      return borrower;
    }

    const borrower = await this.borrowerRepository.findById(id);
    if (!borrower) {
      throw new NotFoundException('Borrower not found');
    }
    return borrower;
  }

  private assertBorrowerScope(borrowerId: string, user: JwtPayload): void {
    if (user.role === Role.BORROWER && user.borrowerId !== borrowerId) {
      throw new ForbiddenException('Access denied to this borrower profile');
    }
  }

  private toResponse(
    borrower: {
      id: string;
      anonymizedName: string;
      creditScore: number;
      riskGrade: string;
      income: number;
      dti: number;
      createdAt: Date;
    },
    role: Role,
  ) {
    const base = {
      id: borrower.id,
      anonymizedName: borrower.anonymizedName,
      createdAt: borrower.createdAt,
    };

    if (role === Role.BORROWER) {
      return base;
    }

    return {
      ...base,
      creditScore: borrower.creditScore,
      riskGrade: borrower.riskGrade,
      income: Number(borrower.income),
      dti: Number(borrower.dti),
    };
  }
}
