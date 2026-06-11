import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Borrower } from '../entities/borrower.entity';

@Injectable()
export class BorrowerRepository {
  constructor(
    @InjectRepository(Borrower)
    private readonly repository: Repository<Borrower>,
  ) {}

  create(data: Partial<Borrower>): Borrower {
    return this.repository.create(data);
  }

  save(borrower: Borrower): Promise<Borrower> {
    return this.repository.save(borrower);
  }

  findById(id: string): Promise<Borrower | null> {
    return this.repository.findOne({ where: { id } });
  }

  findByIdWithApplications(id: string): Promise<Borrower | null> {
    return this.repository
      .createQueryBuilder('borrower')
      .leftJoinAndSelect('borrower.loanApplications', 'loanApplications')
      .leftJoinAndSelect('loanApplications.pricingOptions', 'pricingOptions')
      .where('borrower.id = :id', { id })
      .getOne();
  }

  findScopedById(id: string, borrowerId: string): Promise<Borrower | null> {
    return this.repository
      .createQueryBuilder('borrower')
      .where('borrower.id = :id', { id })
      .andWhere('borrower.id = :borrowerId', { borrowerId })
      .getOne();
  }
}
