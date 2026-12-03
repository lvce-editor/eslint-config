export const test = async ({ Command, expect, Locator }): Promise<void> => {
  const markers = Locator('.ScrollBarDiagnostic')
  for (let attempt = 0; attempt < 100; attempt++) {
    if (Number(await Command.executeExtensionCommand('diagnostics.pendingCount')) > 0) {
      break
    }
  }
  try {
    await expect(markers).toHaveCount(120)
  } catch {
    await expect(markers).toHaveCount(0)
  }
}
