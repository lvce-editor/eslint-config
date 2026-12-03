import json from '@eslint/json'
import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-restricted-dependencies.ts'

const ruleTester = new RuleTester({
  language: 'json/json',
  plugins: {
    json,
  },
})

ruleTester.run('no-restricted-dependencies', rule, {
  invalid: [
    ...['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'].map((section) => ({
      code: JSON.stringify({ [section]: { typescript: '^7.0.2' } }),
      errors: [{ messageId: 'unsupported' }],
    })),
    ...['5.9.3', '*', 'latest', '>=6', '^6 || ^7', '7.0.0-beta.1', 'npm:typescript@6.0.3', 'file:../typescript', ''].map((version) => ({
      code: JSON.stringify({ devDependencies: { typescript: version } }),
      errors: [{ messageId: 'unsupported' }],
    })),
    ...['11.0.0', '^11.0.0', '>=10'].map((version) => ({
      code: JSON.stringify({ devDependencies: { eslint: version } }),
      errors: [{ messageId: 'unsupported' }],
    })),
    {
      code: '{"dependencies":{"blocked-package":"1.0.0"}}',
      errors: [{ messageId: 'forbidden' }],
      options: [{ restrictions: { 'blocked-package': false } }],
    },
    {
      code: '{"dependencies":{"some-package":"^2.0.0"}}',
      errors: [{ messageId: 'unsupported' }],
      options: [{ restrictions: { 'some-package': '^1.0.0' } }],
    },
    {
      code: '{"devDependencies":{"typescript":6}}',
      errors: [{ messageId: 'unsupported' }],
    },
    {
      code: '{"dependencies":{"@lvce-editor/ipc":"^16.0.0","@lvce-editor/json-rpc":"^8.0.0"}}',
      errors: [
        { data: { hint: ' Use @lvce-editor/rpc instead.', name: '@lvce-editor/ipc' }, messageId: 'forbidden' },
        { data: { hint: ' Use @lvce-editor/rpc instead.', name: '@lvce-editor/json-rpc' }, messageId: 'forbidden' },
      ],
    },
    ...(
      [
        ['@lvce-editor/rpc', '^4.19.0', '>=6.0.0'],
        ['@lvce-editor/rpc', '^5.5.0', '>=6.0.0'],
        ['@lvce-editor/rpc', '>=5', '>=6.0.0'],
        ['@lvce-editor/rpc-registry', '^8.6.0', '>=9.0.0'],
        ['@lvce-editor/virtual-dom-worker', '^10.2.0', '>=11.0.0'],
      ] as const
    ).map(([name, version, allowed]) => ({
      code: JSON.stringify({ dependencies: { [name]: version } }),
      errors: [{ data: { allowed, name, version }, messageId: 'unsupported' }],
    })),
  ],
  valid: [
    '{}',
    '[]',
    '{"dependencies":null}',
    '{"custom":{"typescript":"7.0.2"}}',
    '{"dependencies":{"other":"latest","constructor":"1.0.0"}}',
    ...['6.0.3', '^6.0.3', '~6.0.3', '6', '6.x', '>=6.0.0 <7.0.0-0', '6.0.0 - 6.9.0'].map((version) => ({
      code: JSON.stringify({ devDependencies: { typescript: version } }),
    })),
    ...['10.0.0', '10.10.0', '10.99.99', '^10.8.1', '>=10 <11'].map((version) => ({
      code: JSON.stringify({ devDependencies: { eslint: version } }),
    })),
    '{"peerDependencies":{"eslint":">=10.0.0 <11.0.0-0"}}',
    {
      code: '{"dependencies":{"typescript":"7.0.2"}}',
      options: [{ restrictions: { typescript: '^7.0.0' } }],
    },
    '{"dependencies":{"@lvce-editor/rpc":"^6.24.0","@lvce-editor/rpc-registry":"^9.67.1","@lvce-editor/virtual-dom-worker":"^11.25.3"}}',
    '{"dependencies":{"@lvce-editor/rpc":"^7.0.0"}}',
    {
      code: '{"dependencies":{"@lvce-editor/ipc":"^16.0.0","@lvce-editor/json-rpc":"^8.0.0"}}',
      options: [{ restrictions: { '@lvce-editor/ipc': '*', '@lvce-editor/json-rpc': '*' } }],
    },
  ],
})
