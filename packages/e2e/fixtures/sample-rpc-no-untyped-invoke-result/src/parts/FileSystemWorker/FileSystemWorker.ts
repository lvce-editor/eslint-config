// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const invoke = async (method: string, ...params: readonly unknown[]): Promise<any> => {
  return { method, params }
}

export const readFile = async (uri: string): Promise<string> => {
  return uri
}
