#!/usr/bin/env node
// Bundles scripts/pages-worker-entry.mjs (+ the already-built
// build/server/index.js it imports) into a single build/client/_worker.js —
// the file Cloudflare Pages Advanced Mode requires. Run after `npm run
// build`, before `wrangler pages deploy build/client`.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

await build({
  entryPoints: [path.join(root, 'scripts/pages-worker-entry.mjs')],
  outfile: path.join(root, 'build/client/_worker.js'),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  // Runtime-provided modules — never try to bundle these, they don't exist
  // as real packages.
  external: ['cloudflare:*', 'node:*'],
  minify: false,
  logLevel: 'info',
});

console.log('Built build/client/_worker.js for Cloudflare Pages Advanced Mode');
