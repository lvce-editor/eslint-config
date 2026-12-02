export const test = async ({ Command, expect, Locator, Settings }): Promise<void> => {
  await Command.execute('Preferences.update', { 'editor.diagnostics': true })
  await Settings.update({ 'editor.fontSize': 14 })
  const editor = Locator('.Editor')
  await expect(editor).toBeVisible()
}
