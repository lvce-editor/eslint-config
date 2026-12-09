import { type Rpc, LazyTransferMessagePortRpcParent } from '@lvce-editor/rpc'
import { ExtensionManagementWorker, RendererWorker } from '@lvce-editor/rpc-registry'
import { VError } from '@lvce-editor/verror'

const send = (port: MessagePort): Promise<void> => {
  return RendererWorker.sendMessagePortToExtensionManagementWorker(port, 0)
}

export const initializeExtensionManagementWorkerRpc = (): Rpc => {
  try {
    const rpc = LazyTransferMessagePortRpcParent.create({
      commandMap: {},
      send,
    })
    ExtensionManagementWorker.set(rpc)
    return rpc
  } catch (error) {
    throw new VError(error, `Failed to create extension management worker rpc`)
  }
}

export const createExtensionManagementWorkerRpc = (): Rpc => {
  return LazyTransferMessagePortRpcParent.create({
    commandMap: {},
    send,
  })
}
