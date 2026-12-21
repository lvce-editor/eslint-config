import { expect, test } from '@jest/globals'
import { ESLint } from 'eslint'
import config from '../../plugin/index.js'

const eslint = new ESLint({ overrideConfig: [...config], overrideConfigFile: true })

test('shared config rejects unsupported package versions', async () => {
  const [result] = await eslint.lintText('{"devDependencies":{"eslint":"11.0.0","typescript":"7.0.2"}}', { filePath: 'package.json' })
  const diagnostics = result.messages.filter(
    (message: { readonly ruleId: string | null; readonly message: string }) => message.ruleId === 'virtual-dom/no-restricted-dependencies',
  )
  expect(diagnostics).toHaveLength(2)
  expect(diagnostics.map((message: { readonly ruleId: string | null; readonly message: string }) => message.message)).toStrictEqual([
    'Dependency "eslint" must use a version range within "<11.0.0-0"; received "11.0.0".',
    'Dependency "typescript" must use a version range within ">=6.0.0-0 <7.0.0-0"; received "7.0.2".',
  ])
})

test('shared config accepts supported package versions', async () => {
  const [result] = await eslint.lintText('{"devDependencies":{"eslint":"10.8.1","typescript":"^6.0.3"}}', {
    filePath: 'packages/worker/package.json',
  })
  expect(
    result.messages.filter(
      (message: { readonly ruleId: string | null; readonly message: string }) => message.ruleId === 'virtual-dom/no-restricted-dependencies',
    ),
  ).toStrictEqual([])
})

test('shared config rejects low-level and outdated LVCE packages', async () => {
  const [result] = await eslint.lintText(
    '{"dependencies":{"@lvce-editor/ipc":"^16.0.0","@lvce-editor/rpc":"^4.19.0","@lvce-editor/rpc-registry":"^9.67.1"}}',
    { filePath: 'packages/worker/package.json' },
  )
  expect(
    result.messages
      .filter((message: { readonly ruleId: string | null; readonly message: string }) => message.ruleId === 'virtual-dom/no-restricted-dependencies')
      .map((message: { readonly ruleId: string | null; readonly message: string }) => message.message),
  ).toStrictEqual([
    'Dependency "@lvce-editor/ipc" is not allowed. Use @lvce-editor/rpc instead.',
    'Dependency "@lvce-editor/rpc" must use a version range within ">=6.0.0"; received "^4.19.0".',
  ])
})
