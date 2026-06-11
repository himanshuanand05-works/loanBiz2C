import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { of } from 'rxjs';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { LlmWrapperClient } from '../src/ai/clients/llm-wrapper.client';
import { CollateralStatus } from '../src/common/enums/collateral-status.enum';
import { RiskGrade } from '../src/common/enums/risk-grade.enum';
import { Role } from '../src/common/enums/role.enum';

describe('Loan Pricing Engine (e2e)', () => {
  let app: INestApplication<App>;
  let analystToken: string;
  let borrowerToken: string;
  let borrowerId: string;
  let applicationId: string;
  let pricingOptionId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(LlmWrapperClient)
      .useValue({
        query: jest.fn().mockReturnValue(
          Promise.resolve(
            JSON.stringify({
              pricingRationale:
                'Pricing reflects grade B risk, DTI profile, and configured guardrails for this loan structure.',
              borrowerExplanation:
                'Your loan is priced at the anchored rate with an EMI aligned to your repayment capacity.',
              affordabilityAssessment:
                'The estimated EMI remains within a manageable share of monthly income based on provided affordability metrics.',
            }),
          ),
        ),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    const analystLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'analyst@demo.com', password: 'password' })
      .expect(201);

    analystToken = analystLogin.body.accessToken;

    const borrowerProfile = await request(app.getHttpServer())
      .post('/borrowers')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        name: 'Alice Example',
        taxId: '123-45-6789',
        creditScore: 720,
        riskGrade: RiskGrade.B,
        income: 1200000,
        dti: 35,
      })
      .expect(201);

    borrowerId = borrowerProfile.body.id;

    const borrowerRegister = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'borrower@demo.com',
        password: 'password',
        role: Role.BORROWER,
        borrowerId,
      })
      .expect(201);

    borrowerToken = borrowerRegister.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('calculates pricing and persists EMI', async () => {
    const response = await request(app.getHttpServer())
      .post('/pricing/calculate')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        borrowerId,
        loanAmount: 500000,
        tenureMonths: 60,
        collateralStatus: CollateralStatus.PARTIAL,
      })
      .expect(201);

    expect(response.body.finalRate).toBeDefined();
    expect(response.body.emi).toBeGreaterThan(0);
    expect(response.body.baseRate).toBeDefined();
    expect(response.body.riskPremium).toBeDefined();

    pricingOptionId = response.body.id;
    applicationId = response.body.loanApplicationId;
  });

  it('returns what-if comparison when tenure changes', async () => {
    const response = await request(app.getHttpServer())
      .post('/pricing/what-if')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({
        baseApplicationId: applicationId,
        tenureMonths: 84,
      })
      .expect(201);

    expect(response.body.delta.emi).toBeDefined();
    expect(response.body.scenario.finalRate).toBeDefined();
  });

  it('hides internal margins from borrower role', async () => {
    const response = await request(app.getHttpServer())
      .get(`/pricing/${pricingOptionId}`)
      .set('Authorization', `Bearer ${borrowerToken}`)
      .expect(200);

    expect(response.body.finalRate).toBeDefined();
    expect(response.body.emi).toBeDefined();
    expect(response.body.baseRate).toBeUndefined();
    expect(response.body.riskPremium).toBeUndefined();
    expect(response.body.profitabilityMargin).toBeUndefined();
  });

  it('shows full breakdown to analyst role', async () => {
    const response = await request(app.getHttpServer())
      .get(`/pricing/${pricingOptionId}`)
      .set('Authorization', `Bearer ${analystToken}`)
      .expect(200);

    expect(response.body.baseRate).toBeDefined();
    expect(response.body.riskPremium).toBeDefined();
    expect(response.body.profitabilityMargin).toBeDefined();
  });

  it('returns structured AI explanation with mocked LLM', async () => {
    const response = await request(app.getHttpServer())
      .post(`/pricing/${pricingOptionId}/explain`)
      .set('Authorization', `Bearer ${analystToken}`)
      .expect(201);

    expect(response.body.pricingRationale).toBeDefined();
    expect(response.body.borrowerExplanation).toBeDefined();
    expect(response.body.affordabilityAssessment).toBeDefined();
    expect(response.body.source).toBe('llm');
  });
});
