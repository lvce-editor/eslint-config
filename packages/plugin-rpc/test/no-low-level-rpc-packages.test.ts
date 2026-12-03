import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-low-level-rpc-packages.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
})

ruleTester.run('no-low-level-rpc-packages', rule, {
  invalid: [
    {
      code: `import { IpcParentWithNodeForkedProcess, IpcParentWithNodeWorker } from '@lvce-editor/ipc'`,
      errors: [
        {
          data: { name: 'IpcParentWithNodeForkedProcess', replacement: 'NodeForkedProcessRpcParent', source: '@lvce-editor/ipc' },
          messageId: 'useRpcReplacement',
        },
        { data: { name: 'IpcParentWithNodeWorker', replacement: 'NodeWorkerRpcParent', source: '@lvce-editor/ipc' }, messageId: 'useRpcReplacement' },
      ],
    },
    {
      code: `import { IpcParentWithElectronMessagePort } from '@lvce-editor/ipc'`,
      errors: [{ data: { source: '@lvce-editor/ipc' }, messageId: 'noLowLevelPackage' }],
    },
    {
      code: `import * as JsonRpc from '@lvce-editor/json-rpc'`,
      errors: [{ data: { source: '@lvce-editor/json-rpc' }, messageId: 'noLowLevelPackage' }],
    },
    {
      code: `export * from '@lvce-editor/json-rpc'`,
      errors: [{ messageId: 'noLowLevelPackage' }],
    },
    {
      code: `export { resolve } from '@lvce-editor/json-rpc'`,
      errors: [{ messageId: 'noLowLevelPackage' }],
    },
    {
      code: `export { IpcChildWithNodeWorker as Child } from '@lvce-editor/ipc'`,
      errors: [
        { data: { name: 'IpcChildWithNodeWorker', replacement: 'NodeWorkerRpcClient', source: '@lvce-editor/ipc' }, messageId: 'useRpcReplacement' },
      ],
    },
    {
      code: `import type { Ipc } from '@lvce-editor/ipc/dist/types.js'`,
      errors: [{ messageId: 'noLowLevelPackage' }],
      languageOptions: { parser: tseslint.parser },
    },
    {
      code: `const module = await import('@lvce-editor/ipc')`,
      errors: [{ messageId: 'noLowLevelPackage' }],
    },
  ],
  valid: [
    `import { NodeWorkerRpcParent } from '@lvce-editor/rpc'`,
    `import * as RendererWorker from '@lvce-editor/rpc-registry'`,
    `import { something } from '@lvce-editor/ipc-extra'`,
    `const module = await import(name)`,
    `export const value = 1`,
    {
      code: `import { IpcParentWithNodeWorker } from '@lvce-editor/ipc'\nexport * from '@lvce-editor/json-rpc'`,
      options: [{ allow: ['@lvce-editor/ipc', '@lvce-editor/json-rpc'] }],
    },
  ],
})
