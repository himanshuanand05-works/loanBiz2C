import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { PricingOption } from '../entities/pricing-option.entity';

@Injectable()
export class PricingOptionRepository {
  constructor(
    @InjectRepository(PricingOption)
    private readonly repository: Repository<PricingOption>,
  ) {}

  create(data: Partial<PricingOption>): PricingOption {
    return this.repository.create(data);
  }

  save(
    option: PricingOption,
    manager?: EntityManager,
  ): Promise<PricingOption> {
    const repo = manager
      ? manager.getRepository(PricingOption)
      : this.repository;
    return repo.save(option);
  }

  findById(id: string): Promise<PricingOption | null> {
    return this.repository
      .createQueryBuilder('option')
      .leftJoinAndSelect('option.loanApplication', 'application')
      .leftJoinAndSelect('application.borrower', 'borrower')
      .where('option.id = :id', { id })
      .getOne();
  }

  findLatestByApplicationId(
    loanApplicationId: string,
  ): Promise<PricingOption | null> {
    return this.repository
      .createQueryBuilder('option')
      .leftJoinAndSelect('option.loanApplication', 'application')
      .leftJoinAndSelect('application.borrower', 'borrower')
      .where('option.loanApplicationId = :loanApplicationId', {
        loanApplicationId,
      })
      .orderBy('option.createdAt', 'DESC')
      .getOne();
  }
}
