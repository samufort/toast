import { readdirSync } from 'node:fs';
import { defineConfig, type OxlintOverride } from 'oxlint';

const API_SRC = 'apps/toast-api/src';
const LAYERS = ['domain', 'application', 'infrastructure', 'ui'] as const;
type Layer = (typeof LAYERS)[number];

const apiModules = readdirSync(API_SRC, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== 'shared')
  .map((entry) => entry.name);

const inLayer = (layer: Layer) => [`**/${layer}`, `**/${layer}/**`];

const httpFrameworks = ['class-validator', 'class-transformer', 'express'];
const frameworks = [...httpFrameworks, '@nestjs/*', '@prisma/client'];

// Use cases may still use Nest decorators and Prisma (adr/0001).
const sharedDatabase = [
  '!**/shared/infrastructure',
  '!**/shared/infrastructure/database',
  '!**/shared/infrastructure/database/**',
];

const forbiddenByLayer: Record<Layer, string[]> = {
  domain: [
    ...frameworks,
    ...inLayer('application'),
    ...inLayer('infrastructure'),
    ...inLayer('ui'),
  ],
  application: [
    ...httpFrameworks,
    ...inLayer('infrastructure'),
    ...inLayer('ui'),
    ...sharedDatabase,
  ],
  infrastructure: inLayer('ui'),
  ui: inLayer('infrastructure'),
};

const internalsOfOtherModules = (current: string) =>
  apiModules
    .filter((name) => name !== current)
    .flatMap((name) =>
      LAYERS.flatMap((layer) => [`**/${name}/${layer}`, `**/${name}/${layer}/**`]),
    );

const forbidImports = (group: string[], message: string): OxlintOverride['rules'] => ({
  'no-restricted-imports': ['error', { patterns: [{ group, message }] }],
});

const apiArchitecture: OxlintOverride[] = [
  ...apiModules.flatMap((name) => [
    {
      files: [`${API_SRC}/${name}/**/*.ts`],
      rules: forbidImports(
        internalsOfOtherModules(name),
        'Import other modules through their index.ts only.',
      ),
    },
    ...LAYERS.map((layer) => ({
      files: [`${API_SRC}/${name}/${layer}/**/*.ts`],
      rules: forbidImports(
        [...forbiddenByLayer[layer], ...internalsOfOtherModules(name)],
        `The ${layer} layer cannot depend on this import.`,
      ),
    })),
  ]),
  ...(['domain', 'application'] as const).map((layer) => ({
    files: [`${API_SRC}/shared/${layer}/**/*.ts`],
    rules: forbidImports(
      forbiddenByLayer[layer],
      `The shared ${layer} layer cannot depend on this import.`,
    ),
  })),
];

export default defineConfig({
  plugins: ['typescript', 'unicorn', 'oxc', 'import', 'promise', 'react'],
  categories: { correctness: 'error' },
  ignorePatterns: ['**/dist', '**/coverage', '**/node_modules'],
  rules: {
    'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    'no-var': 'error',
    'prefer-const': 'error',
    eqeqeq: 'error',
    'import/no-duplicates': 'error',
    'import/no-default-export': 'error',
    'typescript/ban-ts-comment': 'error',
    'typescript/no-explicit-any': 'error',
    'typescript/await-thenable': 'error',
    'typescript/no-floating-promises': 'error',
    'typescript/no-misused-promises': 'error',
    'typescript/no-unsafe-argument': 'error',
    'typescript/no-unsafe-assignment': 'error',
    'typescript/no-unsafe-call': 'error',
    'typescript/no-unsafe-member-access': 'error',
    'typescript/no-unsafe-return': 'error',
  },
  overrides: [
    {
      files: ['**/*.config.ts'],
      rules: { 'import/no-default-export': 'off' },
    },
    {
      files: ['apps/toast-api/**', 'packages/toast-shared/**'],
      env: { node: true },
    },
    {
      files: ['apps/toast-web/**/*.{ts,tsx}'],
      env: { browser: true },
      rules: {
        'react/rules-of-hooks': 'error',
        'react/exhaustive-deps': 'error',
        'typescript/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
        // Existing debt: pages load data in effects, contexts export their hook next to the provider.
        'react/set-state-in-effect': 'off',
        'react/purity': 'off',
        'react/only-export-components': 'off',
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: ['@/features/*/*', '@/features/*/**'],
                message: 'Import features through their index.ts.',
              },
            ],
          },
        ],
      },
    },
    {
      files: ['apps/toast-web/src/shared/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              { group: ['@/features/**'], message: 'shared/ cannot depend on a feature.' },
            ],
          },
        ],
      },
    },
    ...apiArchitecture,
  ],
});
