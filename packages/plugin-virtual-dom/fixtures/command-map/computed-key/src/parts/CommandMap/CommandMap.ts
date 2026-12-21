const noop = (state: unknown): unknown => state

const prefix = 'Output'

export const commandMap = {
  [`${prefix}.clear`]: noop,
  'Output.focusNext': noop,
}
