export const test = async ({ Explorer }): Promise<void> => {
  await Explorer.focusIndex(0)
  await Explorer.newFile()
}
