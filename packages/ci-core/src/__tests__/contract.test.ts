import { describe, expect, it, vi } from 'vitest';
import type { ReporterConfig, SubmitRequest } from '../types.js';
import { mapStatus } from '../status.js';
import { submitAll } from '../transport.js';
import {
  IngestionDispositionSchema,
  IngestResultsRequestSchema,
} from './fixtures/server-schema.js';

const config: ReporterConfig = {
  token: 'nhf_t',
  environment: 'staging',
  apiUrl: 'https://api.nohotfix.com',
  commitOverride: null,
  component: null,
  dryRun: false,
};

const serverDisposition = {
  commit: null,
  component: 'quote-api',
  environment: 'staging',
  accepted: 1,
  ignored: [],
  appliedToLibrary: 1,
  appliedToOpenRuns: 0,
};

/** Capture the exact JSON body the transport puts on the wire. */
async function sentBody(request: SubmitRequest): Promise<Record<string, unknown>> {
  const fetchImpl = vi.fn(
    async () =>
      ({ ok: true, status: 200, json: async () => serverDisposition }) as unknown as Response,
  );
  await submitAll(config, request, { fetchImpl, retries: 0 });
  const init = (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1];
  return JSON.parse(init.body as string) as Record<string, unknown>;
}

// FR-001: every payload the reporter emits MUST validate against the shipped 056 request
// schema. This test guards that contract WITHOUT a server change — any drift fails CI here.

describe('056 payload contract', () => {
  it('a representative SubmitRequest validates against the server schema', () => {
    const request: SubmitRequest = {
      commit: 'a'.repeat(40),
      environment: 'production',
      results: [
        { ciKey: 'checkout.new-user.complete', status: 'passed', durationMs: 1234 },
        {
          ciKey: 'billing.retry',
          status: 'failed',
          durationMs: 88,
          reportedAt: '2026-06-25T10:00:00.000Z',
        },
        { ciKey: 'auth.timeout', status: 'broken' },
        { ciKey: 'legacy.flow', status: 'skipped', durationMs: 0 },
      ],
    };
    const parsed = IngestResultsRequestSchema.safeParse(request);
    expect(parsed.success).toBe(true);
  });

  it('every status mapStatus can emit is a valid server status', () => {
    for (const outcome of ['passed', 'failed', 'error', 'skipped', 'unknown']) {
      const request: SubmitRequest = {
        commit: 'deadbeef',
        environment: 'staging',
        results: [{ ciKey: 'k', status: mapStatus(outcome) }],
      };
      expect(IngestResultsRequestSchema.safeParse(request).success).toBe(true);
    }
  });

  it('rejects an empty results array (server requires ≥1)', () => {
    const bad = { commit: 'c', environment: 'e', results: [] };
    expect(IngestResultsRequestSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects an off-contract status value', () => {
    const bad = {
      commit: 'c',
      environment: 'e',
      results: [{ ciKey: 'k', status: 'flaky' }],
    };
    expect(IngestResultsRequestSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects a ciKey over 200 chars', () => {
    const bad = {
      commit: 'c',
      environment: 'e',
      results: [{ ciKey: 'x'.repeat(201), status: 'passed' }],
    };
    expect(IngestResultsRequestSchema.safeParse(bad).success).toBe(false);
  });

  // 118 — commit is optional, component is new; both are attribution only.
  it('the body sent without a commit validates and carries no commit key', async () => {
    const body = await sentBody({
      environment: 'staging',
      results: [{ ciKey: 'k', status: 'passed' }],
    });
    expect('commit' in body).toBe(false);
    expect(IngestResultsRequestSchema.safeParse(body).success).toBe(true);
  });

  it('the body sent with a component carries it and validates', async () => {
    const body = await sentBody({
      commit: 'abc123',
      component: 'quote-api',
      environment: 'staging',
      results: [{ ciKey: 'k', status: 'failed' }],
    });
    expect(body.component).toBe('quote-api');
    expect(body.commit).toBe('abc123');
    expect(IngestResultsRequestSchema.safeParse(body).success).toBe(true);
  });

  it('the body sent without a component carries no component key', async () => {
    const body = await sentBody({
      commit: 'abc123',
      environment: 'staging',
      results: [{ ciKey: 'k', status: 'passed' }],
    });
    expect('component' in body).toBe(false);
  });

  it('rejects a component outside the key pattern', () => {
    const bad = {
      component: 'quote api',
      environment: 'e',
      results: [{ ciKey: 'k', status: 'passed' }],
    };
    expect(IngestResultsRequestSchema.safeParse(bad).success).toBe(false);
  });

  it('the server disposition with a null commit parses', () => {
    expect(IngestionDispositionSchema.safeParse(serverDisposition).success).toBe(true);
  });
});
