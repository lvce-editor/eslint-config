import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-top-level-await-in-entry.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
})

ruleTester.run('no-top-level-await-in-entry', rule, {
  invalid: [
    {
      code: `import { WebWorkerRpcClient } from '@lvce-editor/rpc'

const commandMap = {
  'Test.getViews': () => [],
}

await WebWorkerRpcClient.create({ commandMap })`,
      errors: [{ line: 7, messageId: 'noTopLevelAwait' }],
    },
    {
      code: `import { activate, registerView } from '@lvce-editor/api'

await activate()

for (let index = 0; index < 500; index++) {
  registerView({
    create: () => ({}),
    id: \`test.activityBar.manyViews.\${index}\`,
  })
}`,
      errors: [{ line: 3, messageId: 'noTopLevelAwait' }],
    },
    {
      code: `export { activate, deactivate } from './parts/Main/Main.ts'
import { activate } from './parts/Main/Main.ts'

await activate()`,
      errors: [{ line: 4, messageId: 'noTopLevelAwait' }],
      languageOptions: { parser: tseslint.parser },
    },
    {
      code: `import * as Listen from './parts/Listen/Listen.ts'

await Listen.listen()`,
      errors: [{ line: 3, messageId: 'noTopLevelAwait' }],
      languageOptions: { parser: tseslint.parser },
    },
    {
      code: `const rpc = await WebWorkerRpcClient.create({ commandMap })
RendererWorker.set(rpc)`,
      errors: [{ messageId: 'noTopLevelAwait' }],
    },
    {
      code: `export const rpc = await WebWorkerRpcClient.create({ commandMap })`,
      errors: [{ messageId: 'noTopLevelAwait' }],
    },
    {
      code: `if (enabled) {
  await activate()
}`,
      errors: [{ messageId: 'noTopLevelAwait' }],
    },
    {
      code: `try {
  await activate()
} catch (error) {
  console.error(error)
}`,
      errors: [{ messageId: 'noTopLevelAwait' }],
    },
    {
      code: `await activate()
await Listen.listen()`,
      errors: [{ messageId: 'noTopLevelAwait' }, { messageId: 'noTopLevelAwait' }],
    },
    {
      code: `for await (const message of messages) {
  handleMessage(message)
}`,
      errors: [{ messageId: 'noTopLevelAwait' }],
    },
    {
      code: `const { activate } = await import('./parts/Main/Main.ts')
activate()`,
      errors: [{ messageId: 'noTopLevelAwait' }],
    },
    {
      code: `await using rpc = createRpc()`,
      errors: [{ messageId: 'noTopLevelAwait' }],
      languageOptions: { parser: tseslint.parser },
    },
  ],
  valid: [
    `import { WebWorkerRpcClient } from '@lvce-editor/rpc'

const commandMap = {
  'Test.getViews': () => [],
}

const main = async () => {
  await WebWorkerRpcClient.create({ commandMap })
}

main()`,
    {
      code: `export { activate, deactivate } from './parts/Main/Main.ts'
import { activate } from './parts/Main/Main.ts'

const main = async (): Promise<void> => {
  await activate()
}

main()`,
      languageOptions: { parser: tseslint.parser },
    },
    `import * as Main from './parts/Main/Main.ts'

Main.main()`,
    `import { activate } from './parts/Main/Main.ts'

activate()`,
    `async function main() {
  await activate()
  for await (const message of messages) {
    handleMessage(message)
  }
}

main()`,
    `const main = async function () {
  await activate()
}

main()`,
    `const commandMap = {
  async 'Test.run'() {
    await run()
  },
  'Test.stop': async () => {
    await stop()
  },
}`,
    `class Worker {
  async start() {
    await activate()
  }
}`,
    `;(async () => {
  await activate()
})()`,
    `for (const view of views) {
  registerView(view)
}`,
    {
      code: `using rpc = createRpc()`,
      languageOptions: { parser: tseslint.parser },
    },
    `main().catch(handleError)`,
  ],
})
