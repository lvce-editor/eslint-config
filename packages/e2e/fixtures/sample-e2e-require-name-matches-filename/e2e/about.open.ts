export const name = 'about.close'

export const test = async ({ expect, Locator }): Promise<void> => {
  const dialog = Locator('.Dialog')
  await expect(dialog).toBeVisible()
}
