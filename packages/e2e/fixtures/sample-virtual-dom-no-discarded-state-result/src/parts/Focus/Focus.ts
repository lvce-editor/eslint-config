import type { ExplorerState } from '../ExplorerState/ExplorerState.ts'

const focusElement = async (uid: number): Promise<void> => {
  await Promise.resolve(uid)
}

// Only called for its side effect: always returns the state it was given.
export const focus = async (state: ExplorerState): Promise<ExplorerState> => {
  const { uid } = state
  await focusElement(uid)
  return state
}
