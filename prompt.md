You are an expert Principal Software Engineer and Enterprise Architect specializing in NestJS, TypeScript, TypeORM, and Domain-Driven Design (DDD) within the FinTech/Lending space.

Your task is to generate a production-ready, clean-architecture backend codebase for an **AI-Assisted Loan Pricing Engine** based on the product requirements document (PRD) and advanced database optimization constraints outlined below.

---

### I. PROBLEM STATEMENT & BUSINESS CONTEXT
The objective is to build a personalized risk-based loan pricing engine that recommends an interest rate or pricing band for each borrower by balancing risk, profitability, affordability, and conversion likelihood. 

Flat pricing leads to lost revenue or adverse selection. Risk-based pricing addresses this, but financial decisions must be mathematically precise, highly explainable, consistent, and strictly aligned with business guardrails. AI must be applied safely and pragmatically as an explanation layer, never as the unregulated core mathematical decision-maker.

### II. TECHNICAL SCOPE & FUNCTIONAL REQUIREMENTS
Your generated NestJS codebase must implement the following functionality:
1. **Data Ingestion:** Process borrower profiles including Credit Score/Risk Grade, Income, Debt-to-Income (DTI) / FOIR, Loan Amount, Tenure, and Collateral Status.
2. **Deterministic Financial Math:** Calculate the Risk Premium, Recommended Interest Rate/Pricing Band (with absolute Min/Max guardrails), Equated Monthly Installment (EMI), and Affordability Impact.
3. **What-If Scenario Simulation:** Support queries such as "What rate is possible if tenure changes?" or adjustments to the loan amount.
4. **AI-Driven Explanation Layer:** Leverage an external LLM to translate mathematical outputs and borrower risk flags into human-readable, transparent pricing rationales for credit analysts and borrowers.

---

### III. CODEBASE GENERATION INSTRUCTIONS

Generate the NestJS backend implementation following these strict engineering standards:

#### 1. Architecture, Modular Structure, & Database Layer (TypeORM)
Organize the application into a decoupled, modular architecture. Configure TypeORM to connect to an **in-memory SQLite database (`:memory:`)**, ensuring database connections are pooled, singleton-scoped, and reused natively across modules for microsecond-latency processing.

Provide the exact file hierarchy and implement the following modules and relational schemas:
* `DatabaseModule`: Configures the TypeORM database connection globally.
* `BorrowerModule`: Contains the `Borrower` Entity. Fields must include PII (Anonymized at REST), Credit Score, Risk Grade, Income, and DTI. Establishes a **One-to-Many** relationship with the `LoanApplication` entity.
* `PricingEngineModule`: Houses the `LoanApplication` and `PricingOption` Entities. Tracks the deterministic financial calculations (Base Rate + Risk Premium + Profitability Margin), loan amounts, tenures, and final EMIs.
* `AiModule`: Wraps the external LLM integration responsible for processing pricing metadata into conversational justifications.
* `AuditLogModule`: Contains the `AuditLog` Entity. Tracks pricing requests, generated rates, applied constraints, and execution logs. Establishes a **Many-to-One** relation back to the `Borrower`.

#### 2. Strict Coding, Security, & TypeORM Optimizations
* **SQL Injection Prevention:** Explicitly utilize TypeORM's built-in `Repository` API methods (e.g., `.save()`, `.findOne()`) or parameterized input bindings via the `QueryBuilder` (e.g., `.where("borrower.id = :id", { id })`). **Never** accept raw, unescaped string concatenations anywhere in the persistence layer.
* **Database Performance Optimizations:** * Implement **DataMapper** pattern repositories.
  * Explicitly configure **TypeORM Query Caching** on stable metadata reads (like the static risk-tier matrix) to reduce database overhead.
  * Utilize strict **Eager/Lazy Loading strategies** (`relations: ['loanApplications']`) appropriately to mitigate the $N+1$ query problem during batch evaluation or portfolio-level reporting.
  * Wrap critical operations (e.g., executing a pricing option and writing to the audit log simultaneously) inside a atomic database **Transaction** via TypeORM's `EntityManager.transaction()` block.
* **Input Validation:** Use `class-validator` and `class-transformer` on all Request DTOs. Ensure strict validation rules for DTI, loan amounts, tenures, and risk grades.
* **Role-Based Access Control (RBAC):** Implement a custom NestJS Guard (`PricingRolesGuard`) and a custom decorator (`@Roles()`) to simulate data isolation between `Borrower` (who can only see their own final rate/EMI via scope-bound repository lookups) and `Analyst`/`Admin` (who can view internal cost-of-capital assumptions, margins, and raw risk weights).

#### 3. AI Guardrails, Privacy, & Anti-Hallucination Engineering
When implementing the `AiModule` and external LLM API configurations, you must programmatically enforce the following security patterns directly within the TypeScript code:

* **Data Masking & PII Anonymization:** Implement a pre-processor utility that strips or masks all personally identifiable information (PII) like names, tax identifiers, or specific location data before the payload hits the external LLM gateway.
* **Strict Input Anchoring (Anti-Hallucination):** The AI must never calculate the interest rate or EMI. The pricing engine must calculate these deterministically first. Pass these fixed outputs to the AI as immutable context arrays. The prompt template must command the LLM: *"You are an explanation utility. You must never modify or hallucinate the financial outputs, interest rates, or EMIs provided to you. Base your narrative strictly on the provided risk metadata."*
* **Structured Output Schema Enforcement:** Configure the external AI call to enforce a rigid JSON schema response (using a tool like Zod or NestJS validation pipelines). The LLM must return exactly:
  * `pricingRationale` (string - clear business factors for the analyst)
  * `borrowerExplanation` (string - customer-friendly, transparent breakdown)
  * `affordabilityAssessment` (string)
* **Post-Processing Validation Filter (The Circuit Breaker):** Implement an automated interceptor method that scans the generated AI response using a dictionary checklist. If the AI hallucinates unvetted pricing guarantees, references regulatory compliance stamps it shouldn't, or leaks system-level data keys, the circuit breaker must trip, reject the AI output, throw a custom `AiGuardrailException`, and fallback safely to a pre-vetted, static template.

---

### IV. OUTPUT EXPECTATIONS
Please generate the complete codebase clearly, utilizing standard NestJS naming conventions (`*.entity.ts`, `*.controller.ts`, `*.service.ts`, `*.dto.ts`, `*.guard.ts`). Group code logically so it can be easily copied. Do not use lazy shortcuts or leave `// TODO` placeholders for core logic; fully write out the mock financial pricing math formulas, the TypeORM entity relationships with proper decorators (`@Entity()`, `@ManyToOne()`, `@OneToMany()`), and the defensive system prompt arrays.