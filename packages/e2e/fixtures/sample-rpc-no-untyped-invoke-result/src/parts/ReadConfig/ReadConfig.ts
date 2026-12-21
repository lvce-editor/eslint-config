import * as FileSystemWorker from '../FileSystemWorker/FileSystemWorker.ts'

export const readConfig = async (uri: string): Promise<number> => {
  const content = await FileSystemWorker.invoke('FileSystem.readFile', uri)
  return content.length
}

export const readConfigAnnotated = async (uri: string): Promise<number> => {
  const content: string = await FileSystemWorker.invoke('FileSystem.readFile', uri)
  return content.length
}

export const readConfigTyped = async (uri: string): Promise<number> => {
  const content = await FileSystemWorker.readFile(uri)
  return content.length
}

export const readConfigContent = async (uri: string): Promise<string> => {
  const content = await FileSystemWorker.invoke('FileSystem.readFile', uri)
  return content
}
