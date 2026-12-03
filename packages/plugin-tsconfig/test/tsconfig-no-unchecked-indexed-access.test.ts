import json from '@eslint/json'
import { RuleTester } from 'eslint'
import * as rule from '../src/tsconfig-no-unchecked-indexed-access.ts'

const ruleTester = new RuleTester({
  language: 'json/json',
  plugins: {
    json,
  },
})

ruleTester.run('no-unchecked-indexed-access', rule, {
  invalid: [
    {
      code: '{"compilerOptions": { }}',
      errors: [{ column: 2, line: 1, messageId: 'noUncheckedIndexedAccess' }],
    },
    {
      code: '{"compilerOptions": { "strict": true, "noUncheckedIndexedAccess": false }}',
      errors: [{ column: 39, line: 1, messageId: 'noUncheckedIndexedAccess' }],
    },
  ],
  valid: [
    {
      code: '{"compilerOptions": { "noUncheckedIndexedAccess": true }}',
    },
    {
      code: '{"compilerOptions": { "strict": true, "noUncheckedIndexedAccess": true }}',
      language: 'json/jsonc',
    },
    {
      code: '{"extends": "./tsconfig.base.json"}',
    },
  ],
})
