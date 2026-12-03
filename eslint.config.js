import config from './packages/plugin/index.js'
import { defineConfig } from 'eslint/config'
import eslintPlugin from 'eslint-plugin-eslint-plugin'

export default defineConfig([
  ...config,
  {
    files: ['packages/plugin-*/src/rules/**/*.ts'],
    ...eslintPlugin.configs['rules-recommended'],
  },
  {
    files: ['packages/plugin-*/test/**/*.test.ts'],
    ...eslintPlugin.configs['tests-recommended'],
  },
  {
    files: ['packages/e2e/test/**/*.ts'],
    rules: {
      'e2e/no-imports': 'off',
    },
  },
  {
    files: ['packages/plugin-tsconfig/src/*.ts'],
    rules: {
      // Like packages/*/src/rules, these rule modules receive mutable ESLint AST nodes and contexts.
      '@typescript-eslint/prefer-readonly-parameter-types': 'off',
    },
  },
  {
    // TODO: type the ESLint AST nodes in this repository's rules, then remove this override.
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
])
