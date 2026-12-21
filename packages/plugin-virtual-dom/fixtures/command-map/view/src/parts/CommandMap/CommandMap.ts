const wrapCommand = (fn: (state: unknown, ...args: readonly unknown[]) => unknown): ((uid: number, ...args: readonly unknown[]) => unknown) => {
  return (uid, ...args) => fn(uid, ...args)
}

const noop = (state: unknown): unknown => state

export const commandMap = {
  'Extensions.copyExtensionId': wrapCommand(noop),
  'Initialize.initialize': noop,
  'SearchExtensions.closeSuggest': wrapCommand(noop),
  'SourceControl.acceptInput': wrapCommand(noop),
  'SourceControl.acceptWhenExpression': wrapCommand(noop),
  'SourceControl.focusNext': wrapCommand(noop),
  'SourceControl.focusPrevious': wrapCommand(noop),
  'SourceControl.handleClickAt': wrapCommand(noop),
  'SourceControl.handleWheel': wrapCommand(noop),
  'SourceControl.renderEventListeners': noop,
}
