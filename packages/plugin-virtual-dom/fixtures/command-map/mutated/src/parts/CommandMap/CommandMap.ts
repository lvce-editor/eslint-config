const noop = (state: unknown): unknown => state

export const commandMap: Record<string, unknown> = {
  'Editor.cursorDown': noop,
  'Editor.cursorUp': noop,
}

for (const [key, value] of Object.entries(commandMap)) {
  commandMap['EditorText' + key.slice('Editor'.length)] = value
}
