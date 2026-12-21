import type { Test } from '@lvce-editor/test-with-playwright'

export const test: Test = async ({ Command, expect, Locator }) => {
  await Command.execute('Workspace.setUri', 'memfs:///workspace')
  await Command.execute('Explorer.focusIndex', 0)
  const explorer = Locator('.Explorer')
  await expect(explorer).toBeVisible()
}
