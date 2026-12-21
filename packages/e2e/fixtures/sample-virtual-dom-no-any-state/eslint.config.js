import * as config from '../../../plugin/index.js'
import { defineConfig } from 'eslint/config'

export default defineConfig([
  ...config.default,
  ...config.recommendedVirtualDomStrict,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
])
