import * as Rpc from '../Rpc/Rpc.ts'

export const readFiles = async (uris: readonly string[]): Promise<readonly unknown[]> => {
  const contents: unknown[] = []
  for (const uri of uris) {
    const content = await Rpc.invoke('FileSystem.readFile', uri)
    contents.push(content)
  }
  return contents
}
