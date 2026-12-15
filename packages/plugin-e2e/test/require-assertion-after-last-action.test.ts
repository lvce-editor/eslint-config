import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/require-assertion-after-last-action.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

const error = (name: string): { data: { name: string }; messageId: string } => ({ data: { name }, messageId: 'actionAfterLastAssertion' })

ruleTester.run('require-assertion-after-last-action', rule, {
  invalid: [
    {
      code: `
export const test: Test = async ({ ActivityBar, ContextMenu, expect, Locator }) => {
  const explorer = Locator('.ActivityBarItem[title="Explorer"]')
  await expect(explorer).toBeVisible()
  await ActivityBar.handleContextMenu(300, 300, 0, 0)
  const menuItem = Locator('.MenuItem', { hasText: 'Explorer' })
  await expect(menuItem).toBeVisible()

  // act
  await ContextMenu.selectItem('Explorer')

  // assert
  // TODO
}
`,
      errors: [error('ContextMenu.selectItem')],
    },
    {
      code: `
export const test = async ({ Chat, expect, Locator }) => {
  await expect(Locator('.ChatInputBox')).toBeVisible()
  await Chat.handleInput('abc')
  await Chat.handleInputCopy()
}
`,
      errors: [error('Chat.handleInput'), error('Chat.handleInputCopy')],
    },
    {
      code: `
export const test = async ({ Editor }) => {
  await Editor.type('a')
  await Editor.shouldHaveText('a')
  await Editor.type('b')
}
`,
      errors: [error('Editor.type')],
    },
    {
      code: `
export const test = async ({ Command, expect, Locator }) => {
  await expect(Locator('.Chat')).toBeVisible()
  await Command.execute('Chat.openDebugView')
}
`,
      errors: [error("Command.execute('Chat.openDebugView')")],
    },
    {
      code: `
export const test = async ({ Explorer, FileSystem }) => {
  const content = await FileSystem.readFile('/a.txt')
  if (content !== 'a') {
    throw new Error('Expected a')
  }
  await Explorer.focusIndex(0)
}
`,
      errors: [error('Explorer.focusIndex')],
    },
    {
      code: `
export const test = async ({ Editor, expect, Locator }) => {
  for (const row of [1, 2]) {
    await Editor.setDeltaY(row)
    await expect(Locator('.EditorRow')).toHaveText(String(row))
    await Editor.setDeltaY(-row)
  }
}
`,
      errors: [error('Editor.setDeltaY')],
    },
    {
      code: `
export const test = async ({ Search, expect, Locator }) => {
  if (Math.random() > 1) {
    await expect(Locator('.Search')).toBeVisible()
  } else {
    await Search.setReplaceValue('d')
  }
}
`,
      errors: [error('Search.setReplaceValue')],
    },
    {
      code: `
export const test = async ({ Editor, Settings }) => {
  try {
    await Editor.shouldHaveText('a')
    await Editor.type('b')
  } finally {
    await Settings.update({})
  }
}
`,
      errors: [error('Editor.type')],
    },
    {
      code: `
export async function test({ FindWidget, expect, Locator }) {
  await expect(Locator('.FindWidget')).not.toBeVisible()
  await FindWidget.close()
}
`,
      errors: [error('FindWidget.close')],
    },
    {
      code: `
export const test = async ({ Editor: E, expect, Locator }) => {
  await expect(Locator('.Editor')).toBeVisible()
  await E?.type('a')
}
`,
      errors: [error('E.type')],
    },
  ],
  valid: [
    {
      code: `
export const test = async ({ Explorer }) => {
  await Explorer.focusIndex(0)
}
`,
    },
    {
      code: `
export const test = async ({ Editor, expect, Locator }) => {
  await Editor.type('a')
  await expect(Locator('.EditorRow')).toHaveText('a')
}
`,
    },
    {
      code: `
export const test = async ({ Editor, expect, Locator }) => {
  await Editor.type('a')
  await expect(Locator('.EditorRow')).not.toHaveText('b')
}
`,
    },
    {
      code: `
export const test = async ({ Editor, FileSystem }) => {
  await Editor.save()
  await FileSystem.shouldHaveFile('/a.txt', 'a')
}
`,
    },
    {
      code: `
export const test = async ({ Editor, Command }) => {
  await Editor.setText('const x = ;')
  await Command.execute('Editor.waitForDiagnostics')
}
`,
    },
    {
      code: `
export const test = async ({ ChatDebug, Command }) => {
  await ChatDebug.openTabPayload()
  await Command.execute('ChatDebug.shouldHavePayload', {})
}
`,
    },
    {
      code: `
export const test = async ({ Explorer, FileSystem }) => {
  await Explorer.newFile()
  const content = await FileSystem.readFile('/a.txt')
  if (content !== '') {
    throw new Error('Expected an empty file')
  }
}
`,
    },
    {
      code: `
export const test = async ({ Editor, Settings, expect, Locator }) => {
  try {
    await Settings.update({ 'editor.fontSize': 20 })
    await Editor.type('a')
    await expect(Locator('.EditorRow')).toHaveText('a')
  } finally {
    await Settings.update({})
    await Editor.closeAll()
  }
}
`,
    },
    {
      code: `
export const test = async ({ Editor, FileSystem, Main, Settings }) => {
  await Editor.type('a')
  await Editor.shouldHaveText('a')
  await Settings.update({})
  await FileSystem.remove('/a.txt')
  await Main.closeAllEditors()
}
`,
    },
    {
      code: `
export const test = async ({ Command, Editor }) => {
  await Editor.type('a')
  await Editor.shouldHaveText('a')
  await Command.execute('Preferences.update', {})
  await Command.execute('PointerCapture.unmock')
}
`,
    },
    {
      code: `
export const test = async ({ Editor, FileSystem, Locator, expect }) => {
  await Editor.type('a')
  await Editor.shouldHaveText('a')
  const tmpDir = await FileSystem.getTmpDir()
  const isOpen = await Editor.isOpen()
  const uri = await FileSystem.createExecutable('x')
  const resolved = await Editor.resolveUri(tmpDir)
  const row = Locator('.EditorRow').locator('.Token')
}
`,
    },
    {
      code: `
export const test = async ({ Editor, expect, Locator }) => {
  if (true) {
    for (const text of ['a', 'b']) {
      try {
        await Editor.type(text)
        await expect(Locator('.EditorRow')).toContainText(text)
      } catch (error) {
        throw error
      }
    }
  }
}
`,
    },
    {
      code: `
export const test = async ({ Editor, expect, Locator }) => {
  await expect(Locator('.Editor')).toBeVisible()
  const later = async () => {
    await Editor.type('a')
  }
  await helper(Editor)
}
`,
    },
    {
      code: `
const check = async (Editor) => {
  await Editor.shouldHaveText('a')
}

export const test = async ({ Editor }) => {
  await Editor.shouldHaveText('')
  await Editor.type('a')
  await check(Editor)
}
`,
    },
    {
      code: `
export const test = async ({ Editor }) => {
  const trace = async (expected) => {
    const actual = await Editor.getText()
    if (actual !== expected) {
      throw new Error('mismatch')
    }
  }
  await trace('')
  await Editor.type('a')
  await trace('a')
}
`,
    },
    {
      code: `
export const test = async ({ About, KeyBoard, expect }) => {
  await About.show()
  await expect(About).toBeTruthy()
  await KeyBoard.press('Escape')
  await waitUntilHidden(KeyBoard, expect)
}
`,
    },
    {
      code: `
export const test = async (api) => {
  await api.Editor.shouldHaveText('')
  await api.Editor.type('a')
}
`,
    },
    {
      code: `
export const test = async ({ Editor, expect, Locator }) => {
  await expect(Locator('.Editor')).toBeVisible()
  await helperThatTypes()
  await console.log('done')
}
`,
    },
    {
      code: `
export default function ({ Editor }) {
  Editor.shouldHaveText('')
  Editor.type('a')
}
`,
    },
    {
      code: `
export const setup = async ({ Editor }) => {
  await Editor.shouldHaveText('')
  await Editor.type('a')
}
`,
    },
  ],
})
