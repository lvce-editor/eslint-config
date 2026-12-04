import json from '@eslint/json'
import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-redundant-playwright.ts'

const ruleTester = new RuleTester({
  language: 'json/json',
  plugins: {
    json,
  },
})

ruleTester.run('no-redundant-playwright', rule, {
  invalid: [
    {
      code: '{"devDependencies":{"@lvce-editor/test-with-playwright":"22.47.0","playwright":"1.64.1"}}',
      errors: [{ column: 67, line: 1, messageId: 'redundant' }],
    },
    {
      code: '{"dependencies":{"playwright":"1.64.1"},"devDependencies":{"@lvce-editor/test-with-playwright":"22.47.0"}}',
      errors: [{ messageId: 'redundant' }],
    },
    {
      code: '{"devDependencies":{"playwright":"1.64.1"},"optionalDependencies":{"playwright":"1.64.1"},"peerDependencies":{"@lvce-editor/test-with-playwright":"22.47.0"}}',
      errors: [{ messageId: 'redundant' }, { messageId: 'redundant' }],
    },
  ],
  valid: [
    '{}',
    '[]',
    '{"dependencies":null}',
    '{"devDependencies":{"playwright":"1.64.1"}}',
    '{"devDependencies":{"@lvce-editor/test-with-playwright":"22.47.0","playwright-core":"1.64.1"}}',
    '{"devDependencies":{"@lvce-editor/test-with-playwright":"22.47.0"},"overrides":{"playwright":"1.64.1"}}',
  ],
})
