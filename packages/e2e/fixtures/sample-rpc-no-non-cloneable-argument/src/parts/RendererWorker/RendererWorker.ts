export const invoke = async (method: string, ...params: readonly unknown[]): Promise<unknown> => {
  return { method, params }
}
