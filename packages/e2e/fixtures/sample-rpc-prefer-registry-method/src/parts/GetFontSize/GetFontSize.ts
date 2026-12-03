import { RendererWorker } from '@lvce-editor/rpc-registry'

export const getFontSize = async (): Promise<unknown> => {
  return RendererWorker.invoke('Preferences.get', 'editor.fontSize')
}

export const getLineHeight = async (): Promise<unknown> => {
  return RendererWorker.getPreference('editor.lineHeight')
}
