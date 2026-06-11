import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { LoanApplication } from '../entities/loan-application.entity';

@Injectable()
export class LoanApplicationRepository {
  constructor(
    @InjectRepository(LoanApplication)
    private readonly repository: Repository<LoanApplication>,
  ) {}

  create(data: Partial<LoanApplication>): LoanApplication {
    return this.repository.create(data);
  }

  save(
    application: LoanApplication,
    manager?: EntityManager,
  ): Promise<LoanApplication> {
    const repo = manager
      ? manager.getRepository(LoanApplication)
      : this.repository;
    return repo.save(application);
  }

  findById(id: string): Promise<LoanApplication | null> {
    return this.repository
      .createQueryBuilder('application')
      .leftJoinAndSelect('application.borrower', 'borrower')
      .leftJoinAndSelect('application.pricingOptions', 'pricingOptions')
      .where('application.id = :id', { id })
      .getOne();
  }

  findByIdScoped(
    id: string,
    borrowerId: string,
  ): Promise<LoanApplication | null> {
    return this.repository
      .createQueryBuilder('application')
      .leftJoinAndSelect('application.borrower', 'borrower')
      .leftJoinAndSelect('application.pricingOptions', 'pricingOptions')
      .where('application.id = :id', { id })
      .andWhere('application.borrowerId = :borrowerId', { borrowerId })
      .getOne();
  }

  findByBorrowerId(borrowerId: string): Promise<LoanApplication[]> {
    return this.repository
      .createQueryBuilder('application')
      .leftJoinAndSelect('application.pricingOptions', 'pricingOptions')
      .where('application.borrowerId = :borrowerId', { borrowerId })
      .getMany();
  }
}
