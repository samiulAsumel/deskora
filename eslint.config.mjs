import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'build/**',
      '.react-router/**',
      '.wrangler/**',
      'do-worker/.wrangler/**',
      'node_modules/**',
      '**/worker-configuration.d.ts',
    ],
  },
  {
    // app/ is isomorphic — route modules mix browser-rendered components
    // with server-only loaders/actions (SSR), so both global sets apply.
    // route-module files legitimately export loader/action/meta alongside
    // the default component — that's the framework-mode contract, not a
    // fast-refresh violation, so the rule is off for this directory.
    files: ['app/**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.worker },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': 'off',
    },
  },
  {
    files: ['workers/**/*.ts', 'tests/**/*.ts', 'do-worker/**/*.ts'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.worker, ...globals.node },
    },
  },
  {
    files: ['*.config.{js,mjs,ts}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { ecmaVersion: 2022, globals: globals.node },
  }
);
