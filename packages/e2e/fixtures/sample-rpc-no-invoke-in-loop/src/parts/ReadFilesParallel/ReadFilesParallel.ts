import * as Rpc from '../Rpc/Rpc.ts'

const readFile = async (uri: string): Promise<unknown> => {
  return Rpc.invoke('FileSystem.readFile', uri)
}

export const readFilesParallel = async (uris: readonly string[]): Promise<readonly unknown[]> => {
  return Promise.all(uris.map(readFile))
}
