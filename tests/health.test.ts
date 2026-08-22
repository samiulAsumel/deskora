import { describe, expect, it } from 'vitest';
import api from '../workers/api';

// Tests the Hono /api/v1 app directly, not through workers/app.ts — that
// entry imports the `virtual:react-router/server-build` Vite virtual
// module, which only resolves under the real Vite/React Router build
// pipeline, not vitest-pool-workers' bundler. SSR itself is verified by
// curling a real `npm run dev`/build response (see README "Testing").
describe('api scaffold', () => {
  it('GET /health responds ok', async () => {
    const res = await api.request('/health');
    expect(res.status).toBe(200);
    const body = await res.json<{ status: string }>();
    expect(body.status).toBe('ok');
  });
});
