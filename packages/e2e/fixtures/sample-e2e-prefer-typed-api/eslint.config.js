import * as config from '../../../plugin/index.js'
import { defineConfig } from 'eslint/config'

export default defineConfig([
  ...config.default,
  {
    rules: {
      '@typescript-eslint/prefer-readonly-parameter-types': 'off',
    },
  },
])
