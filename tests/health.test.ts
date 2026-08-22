import { SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';

describe('worker scaffold', () => {
  it('GET /api/health responds ok', async () => {
    const res = await SELF.fetch('https://example.com/api/health');
    expect(res.status).toBe(200);
    const body = await res.json<{ status: string }>();
    expect(body.status).toBe('ok');
  });
});
