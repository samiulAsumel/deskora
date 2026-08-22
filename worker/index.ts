import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Env } from './types';

export { FloorDO } from './durable/FloorDO';

const app = new Hono<{ Bindings: Env }>();

// CORS applied in exactly one place. outreach-copilot shipped a real bug from
// a missing verb in Allow-Methods — list every method the API actually uses.
app.use(
  '*',
  cors({
    origin: (origin, c) => (origin === c.env.CORS_ORIGIN ? origin : c.env.CORS_ORIGIN),
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
    credentials: false, // bearer tokens, not cookies — see docs/adr-0003-bearer-auth.md
  })
);

app.get('/api/health', (c) =>
  c.json({ status: 'ok', service: 'roomly-api', time: new Date().toISOString() })
);

// /api/v1/* route modules (auth, bookings, resources, admin, reports...)
// land starting M1. Keeping the mount point here so M1 is a pure addition.

export default app;
