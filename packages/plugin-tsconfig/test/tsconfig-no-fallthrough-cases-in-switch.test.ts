import json from '@eslint/json'
import { RuleTester } from 'eslint'
import * as rule from '../src/tsconfig-no-fallthrough-cases-in-switch.ts'

const ruleTester = new RuleTester({
  language: 'json/json',
  plugins: {
    json,
  },
})

ruleTester.run('no-fallthrough-cases-in-switch', rule, {
  invalid: [
    {
      code: '{"compilerOptions": { }}',
      errors: [{ column: 2, line: 1, messageId: 'noFallthroughCasesInSwitch' }],
    },
    {
      code: '{"compilerOptions": { "strict": true, "noFallthroughCasesInSwitch": false }}',
      errors: [{ column: 39, line: 1, messageId: 'noFallthroughCasesInSwitch' }],
    },
  ],
  valid: [
    {
      code: '{"compilerOptions": { "noFallthroughCasesInSwitch": true }}',
    },
    {
      code: '{"compilerOptions": { "strict": true, "noFallthroughCasesInSwitch": true }}',
      language: 'json/jsonc',
    },
    {
      code: '{"extends": "./tsconfig.base.json"}',
    },
  ],
})
