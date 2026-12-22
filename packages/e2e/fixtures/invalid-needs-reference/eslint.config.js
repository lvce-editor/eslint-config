import * as config from '../../../plugin-github-actions/src/index.ts'
import { defineConfig } from 'eslint/config'

export default defineConfig([
  ...config.default,
  {
    files: ['**/.github/workflows/*.yml'],
    rules: {
      'github-actions/actions-lock': 'off',
    },
  },
])
