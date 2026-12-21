import type { ExplorerState } from '../ExplorerState/ExplorerState.ts'

const readItems = async (root: string): Promise<readonly string[]> => {
  await Promise.resolve()
  return [`${root}/file.txt`]
}

export const refresh = async (state: ExplorerState): Promise<ExplorerState> => {
  const { focused, root, uid } = state
  const items = await readItems(root)
  return {
    focused,
    items,
    root,
    uid,
  }
}
