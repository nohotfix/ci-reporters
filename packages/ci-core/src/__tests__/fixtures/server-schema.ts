// VENDORED COPY of the shipped 056 request/response schema, as changed by 118 (deployed versions).
// Source of truth: `packages/shared/src/schemas/integrations.ts` in the nohotfix.com repo.
// This copy is the oracle for the contract test (FR-001): every payload the reporter emits
// MUST validate against `IngestResultsRequestSchema`. `zod` is a TEST-ONLY devDependency —
// it is never part of the reporter's runtime (FR-016).
//
// If the server contract changes, update this file deliberately and re-run the contract test.
import { z } from 'zod';

export const CiStatusSchema = z.enum(['passed', 'failed', 'broken', 'not_executed', 'skipped']);

export const CiResultInputSchema = z.object({
  ciKey: z.string().min(1).max(200),
  status: CiStatusSchema,
  reportedAt: z.string().datetime().optional(),
  durationMs: z.number().int().nonnegative().optional(),
});

// 118 — `COMPONENT_KEY_PATTERN` in `packages/shared/src/schemas/deployments.ts`.
export const COMPONENT_KEY_PATTERN = /^[A-Za-z0-9_.-]{1,100}$/;
export const ComponentKeySchema = z.string().regex(COMPONENT_KEY_PATTERN);

export const IngestResultsRequestSchema = z.object({
  // 118 (R10) — optional: a batch with no commit is accepted and never dropped.
  commit: z.string().min(1).max(200).optional(),
  // 118 — attribution only; never creates a component.
  component: ComponentKeySchema.optional(),
  environment: z.string().min(1).max(200),
  results: z.array(CiResultInputSchema).min(1).max(2000),
});

export const IngestIgnoredReasonSchema = z.enum(['unknown_ci_key', 'archived_test']);

export const IngestionDispositionSchema = z.object({
  commit: z.string().nullable(),
  component: z.string().nullable(),
  environment: z.string(),
  accepted: z.number().int().nonnegative(),
  ignored: z.array(z.object({ ciKey: z.string(), reason: IngestIgnoredReasonSchema })),
  appliedToLibrary: z.number().int().nonnegative(),
  appliedToOpenRuns: z.number().int().nonnegative(),
});
