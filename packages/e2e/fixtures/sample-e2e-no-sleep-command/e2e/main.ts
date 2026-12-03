export const test = async ({ Command, expect, Locator }): Promise<void> => {
  await Command.execute('Editor.undo')
  await Command.execute('Timeout.sleep', 500)
  const row = Locator('.EditorRow')
  await expect(row).toBeVisible()
}
