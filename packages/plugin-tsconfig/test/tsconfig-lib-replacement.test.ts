import json from '@eslint/json'
import { RuleTester } from 'eslint'
import * as rule from '../src/tsconfig-lib-replacement.ts'

const ruleTester = new RuleTester({
  language: 'json/json',
  plugins: {
    json,
  },
})

ruleTester.run('lib-replacement', rule, {
  invalid: [
    {
      code: '{"compilerOptions": { }}',
      errors: [{ column: 2, line: 1, messageId: 'libReplacement' }],
    },
    {
      code: '{"compilerOptions": { "strict": true, "libReplacement": true }}',
      errors: [{ column: 39, line: 1, messageId: 'libReplacement' }],
    },
  ],
  valid: [
    {
      code: '{"compilerOptions": { "libReplacement": false }}',
    },
    {
      code: '{"compilerOptions": { "strict": true, "libReplacement": false }}',
      language: 'json/jsonc',
    },
    {
      code: '{"extends": "./tsconfig.base.json"}',
    },
  ],
})
