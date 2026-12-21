import { viewCommandMap } from '../ViewCommandMap/ViewCommandMap.ts'

const noop = (state: unknown): unknown => state

export const commandMap = {
  ...viewCommandMap,
  'Preview.clearOutput': noop,
}
