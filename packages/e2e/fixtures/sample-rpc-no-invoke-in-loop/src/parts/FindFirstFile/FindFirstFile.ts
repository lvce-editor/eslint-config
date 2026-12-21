import * as Rpc from '../Rpc/Rpc.ts'

export const findFirstFile = async (uris: readonly string[]): Promise<string | undefined> => {
  for (const uri of uris) {
    const exists = await Rpc.invoke('FileSystem.exists', uri)
    if (exists) {
      return uri
    }
  }
  return undefined
}
