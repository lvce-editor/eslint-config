const noop = (state: unknown): unknown => state

// The command map of an editor widget has no `renderEventListeners` command: the editor owns its elements.
export const commandMap = {
  'FindWidget.create': noop,
  'FindWidget.diff2': noop,
  'FindWidget.handleClickButton': noop,
  'FindWidget.handleFocus': noop,
  'FindWidget.handleInput': noop,
  'FindWidget.render2': noop,
  'FindWidget.replace': noop,
}
