import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Borrower } from './entities/borrower.entity';
import { BorrowerController } from './borrower.controller';
import { BorrowerService } from './borrower.service';
import { BorrowerRepository } from './repositories/borrower.repository';

@Module({
  imports: [TypeOrmModule.forFeature([Borrower])],
  controllers: [BorrowerController],
  providers: [BorrowerService, BorrowerRepository],
  exports: [BorrowerService, BorrowerRepository],
})
export class BorrowerModule {}
