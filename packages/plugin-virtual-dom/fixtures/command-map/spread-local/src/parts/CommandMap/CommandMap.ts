const noop = (state: unknown): unknown => state

export const viewCommandMap = {
  'Dialog.focusNext': noop,
  'Dialog.handleClick': noop,
}

export const commandMap: Readonly<Record<string, unknown>> = {
  'Dialog.create': noop,
  ...viewCommandMap,
  'Dialog.renderEventListeners': noop,
  'Dialog.show': noop,
}
