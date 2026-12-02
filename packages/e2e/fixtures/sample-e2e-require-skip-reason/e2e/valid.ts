// webkit does not support the clipboard API in CI
export const skip = ['webkit']

export const test = async ({ expect, Locator }): Promise<void> => {
  const dialog = Locator('.Dialog')
  await expect(dialog).toBeVisible()
}
