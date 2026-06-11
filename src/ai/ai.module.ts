import { Module, forwardRef } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { PricingEngineModule } from '../pricing-engine/pricing-engine.module';
import { LlmWrapperClient } from './clients/llm-wrapper.client';
import { AiCircuitBreakerService } from './services/ai-circuit-breaker.service';
import { AiExplanationService } from './services/ai-explanation.service';

@Module({
  imports: [HttpModule, forwardRef(() => PricingEngineModule)],
  providers: [LlmWrapperClient, AiCircuitBreakerService, AiExplanationService],
  exports: [AiExplanationService, AiCircuitBreakerService, LlmWrapperClient],
})
export class AiModule {}
