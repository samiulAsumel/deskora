import type { FloorDO } from './durable/FloorDO';

// Cloudflare bindings declared in wrangler.jsonc. Kept as one source of
// truth so every route/middleware imports the same Env shape.
export interface Env {
  DB: D1Database;
  FLOOR_DO: DurableObjectNamespace<FloorDO>;
  CORS_ORIGIN: string;
  // Optional — absent means the mock notification driver is used (see
  // worker/lib/notifications, landing in M5).
  SESSION_SECRET?: string;
  PASSWORD_PEPPER?: string;
  WHATSAPP_CLOUD_API_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_FROM_NUMBER?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  DEMO_SEED_PASSWORD?: string;
}
