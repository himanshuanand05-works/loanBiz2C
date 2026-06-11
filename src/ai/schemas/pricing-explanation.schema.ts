import { z } from 'zod';

export const pricingExplanationSchema = z.object({
  pricingRationale: z.string().min(10),
  borrowerExplanation: z.string().min(10),
  affordabilityAssessment: z.string().min(10),
});

export type PricingExplanation = z.infer<typeof pricingExplanationSchema>;
