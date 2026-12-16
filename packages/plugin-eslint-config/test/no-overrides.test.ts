import json from '@eslint/json'
import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-overrides.ts'

const ruleTester = new RuleTester({
  language: 'json/json',
  plugins: {
    json,
  },
})

ruleTester.run('no-overrides', rule, {
  invalid: [
    {
      code: '{"overrides":{"@lvce-editor/api":{"@lvce-editor/rpc":"6.24.0"}}}',
      errors: [{ column: 2, line: 1, messageId: 'noOverrides' }],
    },
    {
      code: '{"name":"example","overrides":{"left-pad":"1.3.0"}}',
      errors: [{ column: 19, line: 1, messageId: 'noOverrides' }],
    },
    {
      code: '{"devDependencies":{"typescript":"6.0.3"},"overrides":"1.0.0"}',
      errors: [{ messageId: 'noOverrides' }],
    },
    {
      code: '{"overrides":null}',
      errors: [{ messageId: 'noOverrides' }],
    },
  ],
  valid: [
    '{}',
    '[]',
    '{"name":"overrides"}',
    '{"scripts":{"overrides":"node overrides.js"}}',
    '{"dependencies":{"overrides":"1.0.0"}}',
    '{"devDependencies":{"@lvce-editor/test-with-playwright":"22.47.0"},"resolutions":{"left-pad":"1.3.0"}}',
  ],
})
