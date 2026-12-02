export const test = async ({ ClipBoard, ContextMenu }): Promise<void> => {
  await ContextMenu.selectItem('Copy Path')
  await ClipBoard.shouldHaveText('a/b.txt')
}
