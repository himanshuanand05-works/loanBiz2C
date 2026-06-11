---
name: Loan Pricing Engine
overview: Build a production-ready NestJS AI-Assisted Loan Pricing Engine on the existing scaffold in [my-nest-project](my-nest-project), implementing DDD-style modules, TypeORM + in-memory SQLite, deterministic pricing math, Passport JWT RBAC, and a guarded LLM explanation layer via the external llm-wrapper API.
todos:
  - id: deps-config
    content: Install TypeORM, Passport/JWT, class-validator, zod, axios; add ConfigModule + ValidationPipe in main.ts
    status: pending
  - id: database-entities
    content: "Create DatabaseModule (:memory: SQLite) and all entities with OneToMany/ManyToOne relations + custom repositories"
    status: pending
  - id: auth-rbac
    content: Implement AuthModule (Passport JWT), User entity, @Roles decorator, PricingRolesGuard, @CurrentUser
    status: pending
  - id: borrower-module
    content: Build BorrowerModule with PII anonymization at rest and ingestion DTOs
    status: pending
  - id: pricing-engine
    content: Implement PricingCalculatorService (base rate, risk premium, EMI, guardrails), WhatIfService, transactional audit writes
    status: pending
  - id: ai-module
    content: Build llm-wrapper client, anchored prompts, Zod schema, circuit breaker, static fallback template
    status: pending
  - id: api-controllers
    content: Wire all controllers with role-scoped response mapping; update AppModule; remove default scaffold
    status: pending
  - id: tests
    content: Add unit tests for pricing math, PII, circuit breaker, RBAC; rewrite e2e tests for full flows
    status: pending
isProject: false
---

# AI-Assisted Loan Pricing Engine — Execution Plan

## Current State

[my-nest-project](my-nest-project) is a **default NestJS 11 scaffold** with only `AppController` / `AppService`. No TypeORM, validation, auth, or domain code exists yet. The full product spec lives in [my-nest-project/prompt.md](my-nest-project/prompt.md).

**User choices:**
- **LLM:** Custom `llm-wrapper` HTTP API (`POST /llm/query`, Bearer token)
- **Auth:** Passport.js JWT strategy with role-based guards

---

## Target Architecture

```mermaid
flowchart TB
  subgraph api [API Layer]
    AuthCtrl[AuthController]
    BorrowerCtrl[BorrowerController]
    PricingCtrl[PricingController]
  end

  subgraph guards [Security]
    JwtGuard[JwtAuthGuard]
    RolesGuard[PricingRolesGuard]
  end

  subgraph domain [Domain Modules]
    BorrowerMod[BorrowerModule]
    PricingMod[PricingEngineModule]
    AiMod[AiModule]
    AuditMod[AuditLogModule]
  end

  subgraph infra [Infrastructure]
    DbMod[DatabaseModule]
    LlmClient[LlmWrapperClient]
  end

  AuthCtrl --> JwtGuard
  BorrowerCtrl --> JwtGuard --> RolesGuard
  PricingCtrl --> JwtGuard --> RolesGuard

  PricingCtrl --> PricingMod
  PricingCtrl --> AiMod
  BorrowerCtrl --> BorrowerMod
  PricingMod --> AuditMod
  AiMod --> LlmClient

  BorrowerMod --> DbMod
  PricingMod --> DbMod
  AuditMod --> DbMod
```

```mermaid
erDiagram
  Borrower ||--o{ LoanApplication : has
  LoanApplication ||--o{ PricingOption : generates
  Borrower ||--o{ AuditLog : audited

  Borrower {
    uuid id PK
    string anonymizedName
    int creditScore
    string riskGrade
    decimal income
    decimal dti
  }

  LoanApplication {
    uuid id PK
    uuid borrowerId FK
    decimal loanAmount
    int tenureMonths
    string collateralStatus
  }

  PricingOption {
    uuid id PK
    uuid loanApplicationId FK
    decimal baseRate
    decimal riskPremium
    decimal profitabilityMargin
    decimal finalRate
    decimal minRate
    decimal maxRate
    decimal emi
    decimal affordabilityImpact
  }

  AuditLog {
    uuid id PK
    uuid borrowerId FK
    json requestPayload
    json pricingOutput
    json appliedConstraints
    string executionLog
  }
```

---

## Phase 1 — Foundation & Dependencies

Install and wire core packages into [package.json](my-nest-project/package.json):

| Package | Purpose |
|---------|---------|
| `@nestjs/typeorm`, `typeorm`, `better-sqlite3` | In-memory SQLite (`:memory:`) |
| `@nestjs/config` | Env config (JWT secret, LLM URL/token) |
| `@nestjs/passport`, `passport`, `passport-jwt`, `@nestjs/jwt` | JWT auth |
| `class-validator`, `class-transformer` | DTO validation |
| `zod` | AI response schema enforcement |
| `@nestjs/axios`, `axios` | LLM wrapper HTTP client |

Update [main.ts](my-nest-project/src/main.ts):
- Enable `ValidationPipe` globally (`whitelist`, `forbidNonWhitelisted`, `transform`)
- Enable CORS if needed for frontend consumers

Create `.env.example` (not committed secrets):
```
JWT_SECRET=...
JWT_EXPIRES_IN=1h
LLM_WRAPPER_URL=https://llm-wrapper-741152993481.asia-south1.run.app
LLM_WRAPPER_TOKEN=...
```

---

## Phase 2 — Database Layer

### 2.1 `DatabaseModule`
**Path:** `src/database/database.module.ts`

- `TypeOrmModule.forRootAsync` with singleton connection
- SQLite `:memory:` driver, `synchronize: true` (dev), `autoLoadEntities: true`
- Enable TypeORM **query cache** globally (`cache: { duration: 60000 }`) for stable metadata reads

### 2.2 Entities (TypeORM decorators, no raw SQL)

| Entity | Module | Key fields / relations |
|--------|--------|------------------------|
| `Borrower` | BorrowerModule | PII fields stored **anonymized at rest** (`anonymizedName`, hashed `taxIdHash`); `creditScore`, `riskGrade`, `income`, `dti`; `@OneToMany` → `LoanApplication`, `AuditLog` |
| `LoanApplication` | PricingEngineModule | `loanAmount`, `tenureMonths`, `collateralStatus`; `@ManyToOne` → `Borrower`; `@OneToMany` → `PricingOption` |
| `PricingOption` | PricingEngineModule | `baseRate`, `riskPremium`, `profitabilityMargin`, `finalRate`, `minRate`, `maxRate`, `emi`, `affordabilityImpact`; `@ManyToOne` → `LoanApplication` |
| `AuditLog` | AuditLogModule | `requestPayload`, `pricingOutput`, `appliedConstraints`, `executionLog`; `@ManyToOne` → `Borrower` |

### 2.3 DataMapper Repositories
Custom repository classes per entity (inject `Repository<T>` or extend patterns) using only:
- `.save()`, `.findOne()`, `.find()` with parameterized `QueryBuilder`
- **Never** string-concatenated SQL

### 2.4 Loading & Transaction Strategy
- **Eager/lazy:** Use explicit `relations: ['loanApplications', 'pricingOptions']` on batch/portfolio queries; default lazy elsewhere
- **Transactions:** Wrap `pricing calculation + audit log write` in `EntityManager.transaction()` inside `PricingEngineService`

---

## Phase 3 — Auth & RBAC (Passport JWT)

### 3.1 `AuthModule`
**Path:** `src/auth/`

| File | Responsibility |
|------|----------------|
| `auth.module.ts` | Register JwtModule, PassportModule, User entity/repo |
| `jwt.strategy.ts` | Extract JWT, validate payload `{ sub, role, borrowerId? }` |
| `auth.service.ts` | Login/register (seed demo users), sign tokens |
| `auth.controller.ts` | `POST /auth/login`, `POST /auth/register` |
| `user.entity.ts` | `id`, `email`, `passwordHash`, `role` enum: `BORROWER \| ANALYST \| ADMIN`, optional `borrowerId` FK |

### 3.2 Shared RBAC primitives
**Path:** `src/common/`

- `@Roles(...roles)` decorator → `src/common/decorators/roles.decorator.ts`
- `PricingRolesGuard` extends `AuthGuard('jwt')` pattern, reads `@Roles()` metadata
- `@CurrentUser()` decorator for request-scoped user context

### 3.3 Data isolation rules (enforced in services, not just guards)

| Role | Access |
|------|--------|
| `BORROWER` | Own `finalRate` + `emi` only; scoped `borrowerId` from JWT; no margins/weights |
| `ANALYST` | Full pricing breakdown, risk weights, cost-of-capital assumptions |
| `ADMIN` | Analyst access + audit logs + config overrides |

Borrower-scoped lookups: `repository.findOne({ where: { id, borrowerId: user.borrowerId } })` — parameterized, never concatenated.

---

## Phase 4 — Deterministic Pricing Engine

### 4.1 `PricingEngineModule`
**Path:** `src/pricing-engine/`

**Core service:** `PricingCalculatorService`

Deterministic formulas (no AI involvement):

```
baseRate          = lookup from cached RiskTierMatrix (creditScore + riskGrade)
riskPremium       = f(dti, collateralStatus, riskGrade)
profitabilityMargin = internal config (Analyst-visible only)
rawRate           = baseRate + riskPremium + profitabilityMargin
finalRate         = clamp(rawRate, minRate, maxRate)   // absolute guardrails
emi               = P * r * (1+r)^n / ((1+r)^n - 1)   // monthly r = finalRate/12/100
affordabilityImpact = emi / (income/12) * 100          // FOIR-style %
```

- `RiskTierMatrix` stored as seed data entity or in-memory config table; reads use **query cache**
- `collateralStatus` enum: `NONE | PARTIAL | FULL` — reduces risk premium when collateral present

### 4.2 What-If Simulation
**Endpoint:** `POST /pricing/what-if`

`WhatIfService` re-runs `PricingCalculatorService` with overridden `loanAmount` and/or `tenureMonths` without persisting (or optionally persists as draft `PricingOption`). Returns side-by-side comparison: original vs scenario rate/EMI/affordability.

### 4.3 DTOs (class-validator)
- `CreateLoanApplicationDto`: `loanAmount` (min/max), `tenureMonths` (6–360), `collateralStatus`
- `CalculatePricingDto`: borrower profile + loan params
- `WhatIfScenarioDto`: `baseApplicationId` or inline params + `tenureMonths?`, `loanAmount?`

### 4.4 API Endpoints
| Method | Path | Roles |
|--------|------|-------|
| `POST` | `/pricing/calculate` | BORROWER, ANALYST, ADMIN |
| `POST` | `/pricing/what-if` | BORROWER, ANALYST, ADMIN |
| `GET` | `/pricing/:id` | Role-scoped response shaping |

Response DTOs use **serialization groups** or a `PricingResponseMapper` to strip internal fields for `BORROWER` role.

---

## Phase 5 — Borrower & Audit Modules

### 5.1 `BorrowerModule`
- `POST /borrowers` — ingest profile (credit score, income, DTI, risk grade); PII anonymized on save via `PiiAnonymizerUtil`
- `GET /borrowers/:id` — role-scoped
- `GET /borrowers/:id/applications` — with `relations: ['loanApplications']` to avoid N+1

### 5.2 `AuditLogModule`
- Written inside pricing transaction
- `GET /audit-logs` — ADMIN/ANALYST only
- Captures: request payload, computed rates, guardrail constraints applied, timestamps

### 5.3 PII Utility
**Path:** `src/common/utils/pii-anonymizer.util.ts`

- Mask names → `Borrower-XXXX`
- Hash tax IDs at rest (bcrypt or SHA-256 + salt)
- Strip PII before any LLM call

---

## Phase 6 — AI Explanation Layer (llm-wrapper)

### 6.1 `LlmWrapperClient`
**Path:** `src/ai/clients/llm-wrapper.client.ts`

```typescript
POST ${LLM_WRAPPER_URL}/llm/query
Headers: Authorization: Bearer ${LLM_WRAPPER_TOKEN}
Body: {
  prompt: <anchored system + user prompt>,
  metadata: { client: 'pricing-engine', traceId: <uuid> }
}
```

### 6.2 Anti-Hallucination Flow

```mermaid
sequenceDiagram
  participant Pricing as PricingCalculatorService
  participant Mask as PiiAnonymizer
  participant AI as AiExplanationService
  participant LLM as llm-wrapper
  participant CB as CircuitBreaker

  Pricing->>AI: fixed rates EMI risk flags
  AI->>Mask: strip PII
  Mask->>AI: safe payload
  AI->>LLM: anchored prompt never recalculate
  LLM->>CB: raw JSON text
  CB->>CB: Zod validate schema
  CB->>CB: dictionary scan
  alt pass
    CB->>AI: pricingRationale borrowerExplanation affordabilityAssessment
  else fail
    CB->>AI: AiGuardrailException plus static fallback template
  end
```

**Prompt template** (`src/ai/prompts/pricing-explanation.prompt.ts`):
> "You are an explanation utility. You must never modify or hallucinate the financial outputs, interest rates, or EMIs provided to you. Base your narrative strictly on the provided risk metadata."

Immutable context array passed in prompt: `{ finalRate, emi, riskPremium, dti, riskGrade, affordabilityImpact }`.

### 6.3 Structured Output (Zod)
```typescript
z.object({
  pricingRationale: z.string().min(10),
  borrowerExplanation: z.string().min(10),
  affordabilityAssessment: z.string().min(10),
})
```

### 6.4 Circuit Breaker
**Path:** `src/ai/services/ai-circuit-breaker.service.ts`

Reject if response contains:
- Rate/EMI values **not matching** anchored inputs
- Phrases like "guaranteed approval", "regulatory certified", internal key names
- On trip: throw `AiGuardrailException`, return static pre-vetted template from `src/ai/fallbacks/static-explanation.template.ts`

### 6.5 Endpoint
`POST /pricing/:id/explain` — runs AI layer **after** deterministic pricing is persisted; JWT + role guard

---

## Phase 7 — App Wiring & File Hierarchy

Replace default `AppController`/`AppService` with:

```
src/
├── main.ts
├── app.module.ts
├── auth/
├── common/
│   ├── decorators/   (roles, current-user)
│   ├── guards/       (pricing-roles.guard, jwt-auth.guard)
│   ├── exceptions/   (ai-guardrail.exception)
│   ├── enums/        (role, risk-grade, collateral-status)
│   └── utils/        (pii-anonymizer)
├── database/
├── borrower/
│   ├── entities/
│   ├── dto/
│   ├── repositories/
│   ├── borrower.controller.ts
│   ├── borrower.service.ts
│   └── borrower.module.ts
├── pricing-engine/
│   ├── entities/
│   ├── dto/
│   ├── repositories/
│   ├── services/     (pricing-calculator, what-if, pricing-response-mapper)
│   ├── pricing-engine.controller.ts
│   └── pricing-engine.module.ts
├── ai/
│   ├── clients/
│   ├── prompts/
│   ├── schemas/
│   ├── services/
│   ├── fallbacks/
│   └── ai.module.ts
└── audit-log/
    ├── entities/
    ├── audit-log.service.ts
    └── audit-log.module.ts
```

[app.module.ts](my-nest-project/src/app.module.ts) imports: `ConfigModule`, `DatabaseModule`, `AuthModule`, `BorrowerModule`, `PricingEngineModule`, `AiModule`, `AuditLogModule`.

---

## Phase 8 — Testing & Verification

### Unit tests
- `PricingCalculatorService` — EMI math, guardrail clamping, risk premium by DTI/collateral
- `PiiAnonymizerUtil` — masking correctness
- `AiCircuitBreakerService` — hallucination phrase detection, schema validation
- `PricingRolesGuard` — role metadata enforcement

### E2E tests ([test/app.e2e-spec.ts](my-nest-project/test/app.e2e-spec.ts))
Replace hello-world test with:
1. Register/login → obtain JWT per role
2. Create borrower → calculate pricing → verify EMI
3. What-if tenure change → rate delta
4. Borrower GET pricing → no internal margins exposed
5. Analyst GET pricing → full breakdown visible
6. Explain endpoint → valid structured response (mock LLM in test via `HttpService` override)

### Manual smoke test
```bash
npm run start:dev
# Login as analyst → POST /pricing/calculate → POST /pricing/:id/explain
```

---

## Implementation Order (Recommended)

Build bottom-up to avoid integration gaps:

1. Dependencies + Config + DatabaseModule + entities
2. AuthModule (JWT/Passport) + RBAC decorators/guards
3. BorrowerModule (ingestion + PII anonymization)
4. PricingCalculatorService + RiskTierMatrix + transactions + AuditLog
5. What-If simulation + role-scoped response mapping
6. AiModule (llm-wrapper client → prompt → Zod → circuit breaker → fallback)
7. Controllers + global validation pipe
8. Unit + e2e tests

---

## Key Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| LLM returns non-JSON | Parse retry once; circuit breaker → static fallback |
| In-memory DB resets on restart | Acceptable per PRD; seed script for demo data |
| JWT secret in dev | `.env.example` + ConfigModule validation |
| N+1 on portfolio queries | Explicit `relations` + single query with joins |

---

## Success Criteria

- All four PRD capabilities work end-to-end: **ingestion**, **deterministic math**, **what-if**, **AI explanation**
- TypeORM uses parameterized queries only; pricing + audit are transactional
- Borrower role cannot see margins/weights; Analyst/Admin can
- AI never computes rates; circuit breaker trips on hallucination patterns
- `npm run build` and `npm run test:e2e` pass
