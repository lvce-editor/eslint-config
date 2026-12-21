import { RuleTester } from 'eslint'
import * as rule from '../src/rules/prefer-quickpick-select-current-index.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

const testFunction = (body: string): string => {
  return `export const test = async ({ Command, Editor, expect, KeyBoard, Locator, Main, QuickPick }) => {
${body}
}`
}

const invalid = (body: string, action: string, output: string | undefined): RuleTester.InvalidTestCase => {
  return {
    code: testFunction(body),
    errors: [
      {
        data: { action },
        messageId: 'preferSelectCurrentIndex',
        suggestions: output === undefined ? [] : [{ messageId: 'useSelectCurrentIndex', output: testFunction(output) }],
      },
    ],
  }
}

ruleTester.run('prefer-quickpick-select-current-index', rule, {
  invalid: [
    invalid(
      `
  await QuickPick.open()
  await QuickPick.setValue('>Format Document')
  await KeyBoard.press('Enter')
  await Editor.shouldHaveText('a')`,
      'QuickPick.setValue',
      `
  await QuickPick.open()
  await QuickPick.setValue('>Format Document')
  await QuickPick.selectCurrentIndex()
  await Editor.shouldHaveText('a')`,
    ),
    // chat-view-2: chat2.virtual-dom-view.rename-task
    invalid(
      `
  const input = Locator('input[name="QuickPickInput"]')
  await expect(input).toHaveValue('Add worker memory usage')
  await QuickPick.setValue('Memory usage notes')
  await expect(input).toHaveValue('Memory usage notes')
  await KeyBoard.press('Enter')
  await expect(title).toHaveText('Memory usage notes')`,
      'QuickPick.setValue',
      `
  const input = Locator('input[name="QuickPickInput"]')
  await expect(input).toHaveValue('Add worker memory usage')
  await QuickPick.setValue('Memory usage notes')
  await expect(input).toHaveValue('Memory usage notes')
  await QuickPick.selectCurrentIndex()
  await expect(title).toHaveText('Memory usage notes')`,
    ),
    // git: git.quick-pick-commit
    invalid(
      `
  await QuickPick.selectItem('Git: Commit', { waitUntil: 'none' })
  await expect(input).toBeVisible()
  await QuickPick.setValue('Second feature commit')
  await KeyBoard.press('Enter')
  await expect(input).toBeHidden()`,
      'QuickPick.setValue',
      `
  await QuickPick.selectItem('Git: Commit', { waitUntil: 'none' })
  await expect(input).toBeVisible()
  await QuickPick.setValue('Second feature commit')
  await QuickPick.selectCurrentIndex()
  await expect(input).toBeHidden()`,
    ),
    invalid(
      `
  await QuickPick.open()
  await KeyBoard.press('Enter')
  await Editor.shouldHaveText('a')`,
      'QuickPick.open',
      `
  await QuickPick.open()
  await QuickPick.selectCurrentIndex()
  await Editor.shouldHaveText('a')`,
    ),
    invalid(
      `
  await QuickPick.showRecent()
  await QuickPick.focusNext()
  const items = Locator('.QuickPickItem')
  await waitFor(() => expect(items).toHaveCount(2))
  await KeyBoard.press(\`Enter\`)`,
      'QuickPick.focusNext',
      `
  await QuickPick.showRecent()
  await QuickPick.focusNext()
  const items = Locator('.QuickPickItem')
  await waitFor(() => expect(items).toHaveCount(2))
  await QuickPick.selectCurrentIndex()`,
    ),
    invalid(
      `
  await Command.execute('QuickPick.setValue', '>About')
  await KeyBoard.press('Enter')
  await expect(dialog).toBeVisible()`,
      "Command.execute('QuickPick.setValue')",
      undefined,
    ),
    {
      code: `export const test = async (api) => {
  await api.QuickPick.setValue('>About')
  await api.KeyBoard.press('Enter')
  await api.expect(dialog).toBeVisible()
}`,
      errors: [
        {
          data: { action: 'QuickPick.setValue' },
          messageId: 'preferSelectCurrentIndex',
          suggestions: [
            {
              messageId: 'useSelectCurrentIndex',
              output: `export const test = async (api) => {
  await api.QuickPick.setValue('>About')
  await api.QuickPick.selectCurrentIndex()
  await api.expect(dialog).toBeVisible()
}`,
            },
          ],
        },
      ],
    },
    {
      code: `const rename = async (QuickPick, KeyBoard, value) => {
  await QuickPick.setValue(value)
  await KeyBoard.press('Enter')
}`,
      errors: [
        {
          messageId: 'preferSelectCurrentIndex',
          suggestions: [
            {
              messageId: 'useSelectCurrentIndex',
              output: `const rename = async (QuickPick, KeyBoard, value) => {
  await QuickPick.setValue(value)
  await QuickPick.selectCurrentIndex()
}`,
            },
          ],
        },
      ],
    },
  ],
  valid: [
    testFunction(`
  await QuickPick.open()
  await QuickPick.setValue('>Format Document')
  await QuickPick.selectCurrentIndex()
  await Editor.shouldHaveText('a')`),
    testFunction(`
  await QuickPick.setValue('Memory usage notes')
  await expect(input).toHaveValue('Memory usage notes')
  await QuickPick.selectCurrentIndex()
  await expect(title).toHaveText('Memory usage notes')`),
    testFunction(`
  await QuickPick.setValue('>Format Document')
  await QuickPick.selectItem('Format Document')`),
    // Other keys are part of what a quick pick test exercises.
    testFunction(`
  await QuickPick.setValue('>About')
  await KeyBoard.press('Escape')
  await expect(quickPick).toBeHidden()`),
    testFunction(`
  await QuickPick.open()
  await KeyBoard.press('ArrowDown')
  await expect(focused).toHaveText('About')`),
    testFunction(`
  await QuickPick.setValue('>About')
  await KeyBoard.press(key)`),
    // Enter goes to whatever the action in between focused.
    testFunction(`
  await QuickPick.setValue('>Go to Line')
  await QuickPick.selectItem('Go to Line', { waitUntil: 'none' })
  await KeyBoard.press('Enter')`),
    testFunction(`
  await QuickPick.setValue('>About')
  await Main.openUri(uri)
  await KeyBoard.press('Enter')
  await Editor.shouldHaveText('a')`),
    testFunction(`
  await QuickPick.setValue('>About')
  await input.click()
  await KeyBoard.press('Enter')`),
    testFunction(`
  await QuickPick.setValue('>About')
  await closeQuickPick()
  await KeyBoard.press('Enter')`),
    testFunction(`
  await QuickPick.setValue('>About')
  await Command.execute('Editor.focus')
  await KeyBoard.press('Enter')`),
    testFunction(`
  await QuickPick.setValue('>About')
  if (reopen) {
    await Editor.openFind()
  }
  await KeyBoard.press('Enter')`),
    testFunction(`
  await Editor.openCompletion()
  await KeyBoard.press('Enter')
  await Editor.shouldHaveText('a')`),
    testFunction(`
  await KeyBoard.press('Enter')
  await Editor.shouldHaveText('a')`),
    // A locator press targets the element directly.
    testFunction(`
  await QuickPick.setValue('>About')
  await input.press('Enter')`),
    testFunction(`
  await QuickPick.setValue('>About')
  await waitFor(() => KeyBoard.press('Enter'))`),
  ],
})
