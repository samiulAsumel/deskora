import { createContext } from 'react-router';

// React Router v8's context system is a typed token, not a plain
// `context.cloudflare` property (that was the v7 @react-router/cloudflare
// adapter's shape). workers/app.ts sets this once per request; every
// loader/action reads it via `context.get(cloudflareContext)`.
export const cloudflareContext = createContext<{ env: Env; ctx: ExecutionContext }>();
