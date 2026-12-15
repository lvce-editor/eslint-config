export const test = async ({ Command, Editor, expect, Locator }): Promise<void> => {
  // arrange
  await Editor.setCursor(0, 0)

  // act
  Editor.openCompletion()
  EditorCompletion.handlePointerdown(10, 80)
  void Command.execute('EditorCompletion.handlePointerDown', 10, 80)

  // assert
  const token = Locator('.Token.Unknown')
  expect(token).toHaveText('test ')
}
