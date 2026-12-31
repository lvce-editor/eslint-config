export const test = async ({ expect }) => {
  await Extension.addWebExtension('memfs:///extension')
  await expect(panel).toBeVisible()
}
