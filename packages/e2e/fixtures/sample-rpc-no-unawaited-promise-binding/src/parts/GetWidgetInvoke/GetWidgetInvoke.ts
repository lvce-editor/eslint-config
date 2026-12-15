export type Invoke = (method: string, ...params: readonly unknown[]) => Promise<unknown>

const invoke: Invoke = async () => {
  return undefined
}

export const getWidgetInvoke = (): Invoke => {
  return invoke
}
