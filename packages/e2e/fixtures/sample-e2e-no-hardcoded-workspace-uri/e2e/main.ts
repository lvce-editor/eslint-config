export const test = async ({ ClipBoard, FileSystem, Workspace }): Promise<void> => {
  const tmpDir = await FileSystem.getTmpDir()
  await Workspace.setUri(tmpDir)
  await ClipBoard.shouldHaveText('memfs:///workspace/a/b.txt')
  await ClipBoard.shouldHaveText(`${tmpDir}/a/b.txt`)
}
