import { IpcParentWithNodeWorker } from '@lvce-editor/ipc'
import { NodeWorkerRpcParent } from '@lvce-editor/rpc'

export const createIpc = (): unknown => {
  return IpcParentWithNodeWorker
}

export const createRpc = (): unknown => {
  return NodeWorkerRpcParent
}
