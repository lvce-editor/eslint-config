import type { Linter } from 'eslint'
import css from '@eslint/css'
import json from '@eslint/json'
import * as defineConfig from './rules/define-config.ts'
import * as noOverrides from './rules/no-overrides.ts'
import * as noRedundantPlaywright from './rules/no-redundant-playwright.ts'
import * as noStrictContainmentQuickPickItem from './rules/no-strict-containment-quickpick-item.ts'
import * as preferRecommendedActions from './rules/prefer-recommended-actions.ts'
import * as preferRecommendedRegex from './rules/prefer-recommended-regex.ts'
import * as prettierConfig from './rules/prettier-config.ts'

const plugin = {
  configs: {},
  meta: {
    name: 'eslint-config',
    version: '0.0.1',
  },
  rules: {
    'define-config': defineConfig,
    'no-overrides': noOverrides,
    'no-redundant-playwright': noRedundantPlaywright,
    'no-strict-containment-quickpick-item': noStrictContainmentQuickPickItem,
    'prefer-recommended-actions': preferRecommendedActions,
    'prefer-recommended-regex': preferRecommendedRegex,
    'prettier-config': prettierConfig,
  },
}

const recommended: Linter.Config[] = [
  {
    files: ['**/eslint.config.js'],
    plugins: {
      'eslint-config': plugin,
    },
    rules: {
      'eslint-config/define-config': 'error',
      'eslint-config/prefer-recommended-actions': 'error',
      'eslint-config/prefer-recommended-regex': 'error',
    },
  },
]

export const recommendedPackageJson: Linter.Config[] = [
  {
    files: ['**/package.json'],
    language: 'json/json',
    plugins: {
      'eslint-config': plugin,
      json,
    },
    rules: {
      'eslint-config/no-overrides': 'error',
      'eslint-config/no-redundant-playwright': 'error',
      'eslint-config/prettier-config': 'error',
    },
  },
]

export default [...recommended, ...recommendedPackageJson]

export const recommendedQuickPickCss: Linter.Config[] = [
  {
    files: ['**/*.css'],
    language: 'css/css',
    plugins: {
      css,
      'eslint-config': plugin,
    },
    rules: {
      'eslint-config/no-strict-containment-quickpick-item': 'error',
    },
  },
]
