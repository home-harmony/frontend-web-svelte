// @ts-check
// Lives in tooling/ so its imports resolve against tooling/node_modules (TypeScript 6 island).
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const FEATURE_CONTEXTS = [
  'family',
  'accounts',
  'ledger',
  'debt-planner',
  'recurring',
  'budget',
  'goals',
];
const SOURCE = ['**/*.ts', '**/*.svelte', '**/*.svelte.ts'];

/** @param {string} dir @param {string[]} patterns */
const layer = (dir, patterns, message) => ({
  files: SOURCE.map((glob) => `src/${dir}/${glob}`),
  rules: { 'no-restricted-imports': ['error', { patterns: [{ group: patterns, message }] }] },
});

const crossFeatureRules = FEATURE_CONTEXTS.map((ctx) => {
  const others = FEATURE_CONTEXTS.filter((other) => other !== ctx);
  return layer(
    `app/features/${ctx}`,
    others.flatMap((other) => [
      `@app/features/${other}/**`,
      `**/features/${other}/**`,
      `../../${other}/**`,
    ]),
    `ADR-0022: features/${ctx}/ must never import a sibling feature. Promote shared contracts to shared/ or core/context/.`,
  );
});

/** @param {string} svelteConfigDir absolute path of the project root (for svelte.config.js). */
export function createConfig(svelteConfigDir) {
  return defineConfig([
    {
      ignores: [
        'dist/**',
        'coverage/**',
        'tooling/**',
        'src/lib/components/ui/**',
        'src/lib/hooks/**',
      ],
    },
    js.configs.recommended,
    tseslint.configs.recommended,
    svelte.configs.recommended,
    {
      languageOptions: { globals: { ...globals.browser } },
      rules: {
        '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      },
    },
    {
      files: ['**/*.svelte', '**/*.svelte.ts'],
      languageOptions: {
        parserOptions: {
          parser: tseslint.parser,
          extraFileExtensions: ['.svelte'],
          svelteConfig: `${svelteConfigDir}/svelte.config.js`,
        },
      },
      rules: {
        // sv-router intercepts plain <a href> clicks globally; hrefs come from the typed `p()` helper.
        'svelte/no-navigation-without-resolve': 'off',
      },
    },
    {
      // Services build throwaway URLSearchParams for HTTP calls; they are never reactive state.
      files: ['src/app/core/**/services/**'],
      rules: { 'svelte/prefer-svelte-reactivity': 'off' },
    },
    layer(
      'lib',
      ['@app/**', '**/app/**'],
      'lib/ui is the bottom layer and must never import the app.',
    ),
    layer(
      'app/core',
      ['@app/shared/**', '@app/features/**', '**/shared/**', '**/features/**'],
      'ADR-0022: core/ must never import from shared/ or features/.',
    ),
    layer(
      'app/shared',
      ['@app/features/**', '**/features/**'],
      'ADR-0022: shared/ must never import from features/.',
    ),
    ...crossFeatureRules,
  ]);
}
