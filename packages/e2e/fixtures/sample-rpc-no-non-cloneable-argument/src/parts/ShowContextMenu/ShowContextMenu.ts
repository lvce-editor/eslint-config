import * as RendererWorker from '../RendererWorker/RendererWorker.ts'

interface MenuEntry {
  readonly command: string
  readonly label: string
}

const getEntries = async (uid: number): Promise<readonly MenuEntry[]> => {
  return [{ command: 'Explorer.newFile', label: `New File ${uid}` }]
}

const handleSelect = (entry: MenuEntry): string => {
  return entry.command
}

export const showContextMenu = async (uid: number): Promise<void> => {
  const options = {
    entries: await getEntries(uid),
    onSelect: handleSelect,
  }
  await RendererWorker.invoke('ContextMenu.show', uid, options)
  await RendererWorker.invoke('ContextMenu.show', uid, { entries: getEntries(uid) })
  await RendererWorker.invoke('ContextMenu.show', uid, handleSelect)
}

export const showContextMenuFixed = async (uid: number): Promise<void> => {
  const options = {
    entries: await getEntries(uid),
    onSelect: 'ContextMenu.handleSelect',
  }
  await RendererWorker.invoke('ContextMenu.show', uid, options)
  await RendererWorker.invoke('ContextMenu.show', uid, { entries: await getEntries(uid) })
  await RendererWorker.invoke('ContextMenu.show', uid, handleSelect({ command: 'Explorer.newFile', label: 'New File' }))
}
