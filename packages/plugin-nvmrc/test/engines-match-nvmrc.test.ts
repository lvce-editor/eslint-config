import json from '@eslint/json'
import { RuleTester } from 'eslint'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as rule from '../src/rules/engines-match-nvmrc.ts'

const createRepository = (nvmrc: string | undefined): string => {
  const root = mkdtempSync(join(tmpdir(), 'engines-match-nvmrc-'))
  mkdirSync(join(root, '.git'))
  mkdirSync(join(root, 'packages', 'app'), { recursive: true })
  if (nvmrc !== undefined) {
    writeFileSync(join(root, '.nvmrc'), nvmrc)
  }
  return root
}

const node26 = createRepository('26.12.1\n')
const node26Prefixed = createRepository('v26.12.0\n')
const withoutNvmrc = createRepository(undefined)

const ruleTester = new RuleTester({
  language: 'json/json',
  plugins: {
    json,
  },
})

ruleTester.run('engines-match-nvmrc', rule, {
  invalid: [
    {
      code: '{"engines": {"node": ">=18"}}',
      errors: [{ data: { lowest: '18.0.0', minimumVersion: '20.0.0', range: '>=18' }, messageId: 'engineBelowMinimum' }],
      filename: join(node26, 'package.json'),
    },
    {
      code: '{"engines": {"node": "^24.0.0"}}',
      errors: [{ data: { nvmrc: '26.12.1', range: '^24.0.0' }, messageId: 'nvmrcOutsideEngines' }],
      filename: join(node26, 'packages', 'app', 'package.json'),
    },
    {
      code: '{"engines": {"node": ">=26.12.1"}}',
      errors: [{ data: { nvmrc: '26.12.0', range: '>=26.12.1' }, messageId: 'nvmrcOutsideEngines' }],
      filename: join(node26Prefixed, 'package.json'),
    },
    {
      code: '{"engines": {"node": "latest"}}',
      errors: [{ messageId: 'invalidRange' }],
      filename: join(node26, 'package.json'),
    },
    {
      code: '{"engines": {"node": ">=22"}}',
      errors: [{ messageId: 'engineBelowMinimum' }],
      filename: join(withoutNvmrc, 'package.json'),
      options: [{ minimumVersion: '24.0.0' }],
    },
  ],
  valid: [
    {
      code: '{"engines": {"node": ">=24"}}',
      filename: join(node26, 'package.json'),
    },
    {
      code: '{"engines": {"node": "^26.12.1"}}',
      filename: join(node26, 'packages', 'app', 'package.json'),
    },
    {
      code: '{"name": "app"}',
      filename: join(node26, 'package.json'),
    },
    {
      code: '{"engines": {"vscode": "^1.0.0"}}',
      filename: join(node26, 'package.json'),
    },
    {
      code: '{"engines": {"node": "^24.0.0"}}',
      filename: join(withoutNvmrc, 'package.json'),
    },
    {
      code: '{"config": {"engines": {"node": "^18.0.0"}}}',
      filename: join(node26, 'package.json'),
    },
  ],
})
