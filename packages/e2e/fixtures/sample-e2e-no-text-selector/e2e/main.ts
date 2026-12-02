export const test = async ({ expect, Locator }): Promise<void> => {
  const file1 = Locator('text=file1.txt')
  const file2 = Locator('.TreeItem[aria-label="file2.txt"]')
  await expect(file1).toBeVisible()
  await expect(file2).toBeVisible()
}
