import json from '@eslint/json'
import { RuleTester } from 'eslint'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as rule from '../src/rules/prettier-config.ts'

const workspaceWithoutConfig = mkdtempSync(join(tmpdir(), 'prettier-config-'))
const workspaceWithConfigFile = mkdtempSync(join(tmpdir(), 'prettier-config-'))
writeFileSync(join(workspaceWithConfigFile, '.prettierrc'), '{}')

const ruleTester = new RuleTester({
  language: 'json/json',
  plugins: {
    json,
  },
})

ruleTester.run('prettier-config', rule, {
  invalid: [
    {
      code: '{\n  "name": "a",\n  "prettier": {\n    "semi": false,\n    "singleQuote": true\n  }\n}',
      errors: [{ line: 3, messageId: 'differentPrettierConfig' }],
      output: '{\n  "name": "a",\n  "prettier": {\n    "printWidth": 150,\n    "semi": false,\n    "singleQuote": true\n  }\n}',
    },
    {
      code: '{"prettier": {"printWidth": 120, "semi": false, "singleQuote": true}}',
      errors: [{ messageId: 'differentPrettierConfig' }],
      output: '{"prettier": {\n  "printWidth": 150,\n  "semi": false,\n  "singleQuote": true\n}}',
    },
    {
      code: '{"prettier": {"printWidth": 150, "semi": false, "singleQuote": true, "tabWidth": 4}}',
      errors: [{ messageId: 'differentPrettierConfig' }],
      output: '{"prettier": {\n  "printWidth": 150,\n  "semi": false,\n  "singleQuote": true\n}}',
    },
    {
      code: '{"prettier": "@company/prettier-config"}',
      errors: [{ messageId: 'differentPrettierConfig' }],
      output: '{"prettier": {\n  "printWidth": 150,\n  "semi": false,\n  "singleQuote": true\n}}',
    },
    {
      code: '{"name": "root", "workspaces": ["packages/*"]}',
      errors: [{ messageId: 'missingPrettierConfig' }],
      filename: join(workspaceWithoutConfig, 'package.json'),
    },
    {
      code: '{"prettier": {"semi": true}}',
      errors: [{ messageId: 'differentPrettierConfig' }],
      options: [{ config: { semi: false } }],
      output: '{"prettier": {\n  "semi": false\n}}',
    },
  ],
  valid: [
    '{"prettier": {"printWidth": 150, "semi": false, "singleQuote": true}}',
    '{"prettier": {"singleQuote": true, "semi": false, "printWidth": 150}}',
    '{"name": "worker", "version": "0.0.0-dev"}',
    '[]',
    {
      code: '{"name": "root", "workspaces": ["packages/*"]}',
      filename: join(workspaceWithConfigFile, 'package.json'),
    },
    {
      code: '{"prettier": {"semi": false}}',
      options: [{ config: { semi: false } }],
    },
  ],
})
