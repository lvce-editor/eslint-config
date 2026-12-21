import type { ExplorerState } from '../ExplorerState/ExplorerState.ts'
import * as Focus from '../Focus/Focus.ts'
import * as Refresh from '../Refresh/Refresh.ts'

export const handleWorkspaceChange = async (state: ExplorerState): Promise<ExplorerState> => {
  await Refresh.refresh(state)
  return state
}

export const handleWorkspaceChangeFixed = async (state: ExplorerState): Promise<ExplorerState> => {
  await Focus.focus(state)
  return Refresh.refresh(state)
}
