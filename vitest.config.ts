import { defineConfig } from 'vitest/config';
import { cloudflareTest } from '@cloudflare/vitest-pool-workers';

// Runs tests inside a real Workers runtime (workerd), not a Node mock — the
// only way to exercise a real FloorDO under concurrent requests, which is
// what backs the "zero double-booking" claim (see M2's concurrency test).
//
// vitest-pool-workers 0.22 (Vitest 4) replaced the old `defineWorkersConfig`
// wrapper with a plugin — `cloudflareTest()` — added to a normal Vitest
// config instead.
//
// Points at wrangler.test.jsonc, not wrangler.jsonc — see that file's
// comment for why (LISTING_DO's cross-script binding can't resolve inside
// the test harness).
export default defineConfig({
  plugins: [cloudflareTest({ wrangler: { configPath: './wrangler.test.jsonc' } })],
});
