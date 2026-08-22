import { defineConfig } from 'vitest/config';
import { cloudflareTest } from '@cloudflare/vitest-pool-workers';

// Runs tests inside a real Workers runtime (workerd), not a Node mock — the
// only way to exercise a real FloorDO under concurrent requests, which is
// what backs the "zero double-booking" claim (see M2's concurrency test).
//
// vitest-pool-workers 0.22 (Vitest 4) replaced the old `defineWorkersConfig`
// wrapper with a plugin — `cloudflareTest()` — added to a normal Vitest
// config instead.
export default defineConfig({
  plugins: [cloudflareTest({ wrangler: { configPath: './wrangler.jsonc' } })],
});
