export const test = async ({ expect, Locator }): Promise<void> => {
  const firstEntry = Locator('.AdditionalDetailsEntry:nth-of-type(1)')
  const entries = Locator('.AdditionalDetailsEntry')
  const secondEntry = entries.nth(1)
  await expect(firstEntry).toBeVisible()
  await expect(secondEntry).toBeVisible()
}
