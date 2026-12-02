export const test = async ({ expect, Locator }): Promise<void> => {
  const dialogContent = Locator('.DialogContent').first()
  const tabs = Locator('.MainTab')
  const lastTab = tabs.last()
  await expect(dialogContent).toBeVisible()
  await expect(lastTab).toBeVisible()
}
