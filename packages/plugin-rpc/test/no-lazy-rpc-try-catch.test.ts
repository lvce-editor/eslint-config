import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-lazy-rpc-try-catch.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
})

ruleTester.run('no-lazy-rpc-try-catch', rule, {
  invalid: [
    {
      code: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
import { ExtensionManagementWorker, RendererWorker } from '@lvce-editor/rpc-registry'
import { VError } from '@lvce-editor/verror'

const send = (port) => {
  return RendererWorker.sendMessagePortToExtensionManagementWorker(port, 0)
}

export const initializeExtensionManagementWorkerRpc = () => {
  try {
    const rpc = LazyTransferMessagePortRpcParent.create({
      commandMap: {},
      send,
    })
    ExtensionManagementWorker.set(rpc)
    return rpc
  } catch (error) {
    throw new VError(error, \`Failed to create extension management worker rpc\`)
  }
}
`,
      errors: [
        {
          column: 3,
          data: { name: 'LazyTransferMessagePortRpcParent' },
          endColumn: 6,
          line: 10,
          messageId: 'noLazyRpcTryCatch',
        },
      ],
      output: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
import { ExtensionManagementWorker, RendererWorker } from '@lvce-editor/rpc-registry'
import { VError } from '@lvce-editor/verror'

const send = (port) => {
  return RendererWorker.sendMessagePortToExtensionManagementWorker(port, 0)
}

export const initializeExtensionManagementWorkerRpc = () => {
  const rpc = LazyTransferMessagePortRpcParent.create({
    commandMap: {},
    send,
  })
  ExtensionManagementWorker.set(rpc)
  return rpc
}
`,
    },
    {
      code: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
import { VError } from '@lvce-editor/verror'

export const createEditorWorkerRpc = async () => {
  try {
    const rpc = await LazyTransferMessagePortRpcParent.create({
      commandMap: {},
      send: (port) => sendMessagePortToEditorWorker(port, 0),
    })
    return rpc
  } catch (error) {
    throw new VError(error, 'Failed to create editor worker rpc')
  }
}
`,
      errors: [{ messageId: 'noLazyRpcTryCatch' }],
      output: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
import { VError } from '@lvce-editor/verror'

export const createEditorWorkerRpc = async () => {
  const rpc = await LazyTransferMessagePortRpcParent.create({
    commandMap: {},
    send: (port) => sendMessagePortToEditorWorker(port, 0),
  })
  return rpc
}
`,
    },
    {
      code: `import { LazyNodeWorkerRpcParent as Lazy } from '@lvce-editor/rpc'
export const create = () => {
  try {
    return Lazy.create({ commandMap: {}, path: '/test/worker.js' })
  } catch {
    return undefined
  }
}`,
      errors: [{ data: { name: 'LazyNodeWorkerRpcParent' }, messageId: 'noLazyRpcTryCatch' }],
      output: `import { LazyNodeWorkerRpcParent as Lazy } from '@lvce-editor/rpc'
export const create = () => {
  return Lazy.create({ commandMap: {}, path: '/test/worker.js' })
}`,
    },
    {
      code: `import * as Rpc from '@lvce-editor/rpc'
import { RendererProcess } from '@lvce-editor/rpc-registry'
export const initialize = async () => {
  try {
    const rpc = await Rpc.LazyTransferMessagePortRpcParentSmall.create({ commandMap: {}, send })
    RendererProcess.set(rpc)
  } catch (error) {
    console.error(error)
  }
}`,
      errors: [{ data: { name: 'LazyTransferMessagePortRpcParentSmall' }, messageId: 'noLazyRpcTryCatch' }],
      output: `import * as Rpc from '@lvce-editor/rpc'
import { RendererProcess } from '@lvce-editor/rpc-registry'
export const initialize = async () => {
  const rpc = await Rpc.LazyTransferMessagePortRpcParentSmall.create({ commandMap: {}, send })
  RendererProcess.set(rpc)
}`,
    },
    {
      // Comments between statements are kept.
      code: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
export const create = () => {
  try {
    const rpc = LazyTransferMessagePortRpcParent.create({ commandMap: {}, send })
    // the rpc connects on first use
    return rpc
  } catch (error) {
    throw error
  }
}`,
      errors: [{ messageId: 'noLazyRpcTryCatch' }],
      output: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
export const create = () => {
  const rpc = LazyTransferMessagePortRpcParent.create({ commandMap: {}, send })
  // the rpc connects on first use
  return rpc
}`,
    },
    {
      // Unwrapping would redeclare rpc in the function scope.
      code: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
export const create = (rpc) => {
  try {
    const rpc = LazyTransferMessagePortRpcParent.create({ commandMap: {}, send })
    return rpc
  } catch (error) {
    throw error
  }
}`,
      errors: [{ messageId: 'noLazyRpcTryCatch' }],
      output: null,
    },
    {
      // Unwrapping would shadow the outer rpc used after the try statement.
      code: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
const rpc = undefined
export const create = () => {
  try {
    const rpc = LazyTransferMessagePortRpcParent.create({ commandMap: {}, send })
    Registry.set(rpc)
  } catch (error) {
    throw error
  }
  return rpc
}`,
      errors: [{ messageId: 'noLazyRpcTryCatch' }],
      output: null,
    },
    {
      // A finally block is not removed automatically.
      code: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
export const create = () => {
  try {
    return LazyTransferMessagePortRpcParent.create({ commandMap: {}, send })
  } catch (error) {
    throw error
  } finally {
    done()
  }
}`,
      errors: [{ messageId: 'noLazyRpcTryCatch' }],
      output: null,
    },
    {
      // A comment before the first statement would be lost.
      code: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
export const create = () => {
  try {
    // create the rpc
    return LazyTransferMessagePortRpcParent.create({ commandMap: {}, send })
  } catch (error) {
    throw error
  }
}`,
      errors: [{ messageId: 'noLazyRpcTryCatch' }],
      output: null,
    },
    {
      // Unwrapping several statements requires a statement list.
      code: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
export const create = (enabled) => {
  if (enabled)
    try {
      const rpc = LazyTransferMessagePortRpcParent.create({ commandMap: {}, send })
      Registry.set(rpc)
    } catch (error) {
      throw error
    }
}`,
      errors: [{ messageId: 'noLazyRpcTryCatch' }],
      output: null,
    },
    {
      // Multi-line template literal content is not re-indented.
      code: `import { LazyNodeWorkerRpcParent } from '@lvce-editor/rpc'
export const create = () => {
  try {
    return LazyNodeWorkerRpcParent.create({
      commandMap: {},
      path: \`/test/
    worker.js\`,
    })
  } catch (error) {
    throw error
  }
}`,
      errors: [{ messageId: 'noLazyRpcTryCatch' }],
      output: `import { LazyNodeWorkerRpcParent } from '@lvce-editor/rpc'
export const create = () => {
  return LazyNodeWorkerRpcParent.create({
    commandMap: {},
    path: \`/test/
    worker.js\`,
  })
}`,
    },
  ],
  valid: [
    {
      // Non-lazy RPCs connect while being created.
      code: `import { TransferMessagePortRpcParent } from '@lvce-editor/rpc'
export const create = async () => {
  try {
    return await TransferMessagePortRpcParent.create({ commandMap: {}, send })
  } catch (error) {
    throw new VError(error, 'Failed to create rpc')
  }
}`,
    },
    {
      // Other statements can throw.
      code: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
export const create = async () => {
  try {
    const rpc = LazyTransferMessagePortRpcParent.create({ commandMap: {}, send })
    await rpc.invoke('Initialize.initialize')
    return rpc
  } catch (error) {
    throw new VError(error, 'Failed to initialize rpc')
  }
}`,
    },
    {
      code: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
export const create = async () => {
  try {
    const { port } = await getPort()
    return LazyTransferMessagePortRpcParent.create({ commandMap: {}, send: () => port })
  } catch (error) {
    throw error
  }
}`,
    },
    {
      code: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
export const create = () => {
  const rpc = LazyTransferMessagePortRpcParent.create({ commandMap: {}, send })
  return rpc
}`,
    },
    {
      // Not imported from @lvce-editor/rpc.
      code: `import { LazyTransferMessagePortRpcParent } from './LazyTransferMessagePortRpcParent.ts'
export const create = () => {
  try {
    return LazyTransferMessagePortRpcParent.create({ commandMap: {}, send })
  } catch (error) {
    throw error
  }
}`,
    },
    {
      code: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
export const create = () => {
  try {
    return LazyTransferMessagePortRpcParent.dispose()
  } catch (error) {
    throw error
  }
}`,
    },
    {
      code: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
export const create = () => {
  try {
    const rpc = LazyTransferMessagePortRpcParent.create({ commandMap: {}, send })
    Registry.set(other)
    return rpc
  } catch (error) {
    throw error
  }
}`,
    },
    {
      code: `import { LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
export const create = () => {
  try {
  } catch (error) {
    throw error
  }
  return LazyTransferMessagePortRpcParent.create({ commandMap: {}, send })
}`,
    },
  ],
})
