export const skip = 1

export const test = async ({ expect, Locator }): Promise<void> => {
  const dialog = Locator('.Dialog')
  await expect(dialog).toBeVisible()
}
