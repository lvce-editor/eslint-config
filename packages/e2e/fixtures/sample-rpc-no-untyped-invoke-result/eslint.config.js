import * as config from '../../../plugin/index.js'
import { defineConfig } from 'eslint/config'

export default defineConfig([
  ...config.default,
  {
    files: ['**/*.ts'],
    rules: {
      'rpc/no-untyped-invoke-result': 'error',
    },
  },
])
