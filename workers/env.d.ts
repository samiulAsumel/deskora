// Secrets (set via `.dev.vars` locally, `wrangler secret put` in
// production) aren't declared in wrangler.jsonc — only non-secret `vars`
// are — so `wrangler types` can't generate types for them. Declared by hand
// here and merged into the generated `Env` interface (worker-configuration.d.ts)
// via TypeScript's global interface merging. Keep this list in sync with
// .dev.vars.example.
interface Env {
  // Optional on purpose: the real r2_buckets binding in wrangler.jsonc is
  // temporarily commented out (R2 isn't enabled on this Cloudflare account
  // yet). Declared here so photo-upload code can typecheck against a
  // possibly-missing binding and degrade gracefully instead of failing to
  // compile. Remove this line once the real binding is restored.
  LISTING_IMAGES?: R2Bucket;
  SESSION_SECRET?: string;
  PASSWORD_PEPPER?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_PUBLISHABLE_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_CONNECT_CLIENT_ID?: string;
  WHATSAPP_CLOUD_API_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_FROM_NUMBER?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  DEMO_SEED_PASSWORD?: string;
}
