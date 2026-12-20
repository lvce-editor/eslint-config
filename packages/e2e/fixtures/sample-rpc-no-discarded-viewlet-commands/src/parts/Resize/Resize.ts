import { RendererWorker } from '@lvce-editor/rpc-registry'

interface PanelState {
  readonly childUid: number
}

const applyViewletCommands = async (commands: readonly unknown[]): Promise<void> => {
  if (commands.length === 0) {
    return
  }
  await RendererWorker.invoke('Viewlet.applyCommands', commands)
}

export const resize = async (state: PanelState, dimensions: unknown): Promise<PanelState> => {
  await RendererWorker.resizeViewlet(state.childUid, dimensions)
  return state
}

export const resizeAndApply = async (state: PanelState, dimensions: unknown): Promise<PanelState> => {
  const commands = await RendererWorker.resizeViewlet(state.childUid, dimensions)
  await applyViewletCommands(commands)
  return state
}
