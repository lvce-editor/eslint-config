import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/require-await.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('require-await', rule, {
  invalid: [
    {
      code: `
export const test = async ({ EditorCompletion, expect, Locator }) => {
  EditorCompletion.handlePointerdown(10, 80)
  const token = Locator('.Token')
  await expect(token).toHaveText('test')
}
`,
      errors: [{ line: 3, messageId: 'requireAwait' }],
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const token = Locator('.Token')
  expect(token).toHaveText('test')
}
`,
      errors: [{ line: 4, messageId: 'requireAwait' }],
    },
    {
      code: `
export const test = async ({ Command, expect, Locator }) => {
  Command.execute('EditorCompletion.handlePointerDown', 10, 80)
  Locator('.Token').click()
  await expect(Locator('.Token')).toBeVisible()
}
`,
      errors: [
        { line: 3, messageId: 'requireAwait' },
        { line: 4, messageId: 'requireAwait' },
      ],
    },
    {
      // The API object was not destructured, so its type cannot be resolved.
      code: `
export const test = async ({ Command }) => {
  await Command.execute('Editor.openCompletion')
  EditorCompletion.handlePointerdown(10, 80)
}
`,
      errors: [{ line: 4, messageId: 'requireAwait' }],
    },
    {
      code: `
export async function test({ Editor }) {
  if (Editor) {
    Editor.openCompletion()
  }
}
`,
      errors: [{ line: 4, messageId: 'requireAwait' }],
    },
    {
      code: `
export const test = async ({ Explorer }) => {
  for (let i = 0; i < 3; i++) {
    Explorer.focusNext()
  }
}
`,
      errors: [{ line: 4, messageId: 'requireAwait' }],
    },
    {
      code: `
export const test = async ({ Editor }) => {
  Editor?.openCompletion()
}
`,
      errors: [{ line: 3, messageId: 'requireAwait' }],
    },
    {
      code: `
export const test = async (api) => {
  api.Editor.openCompletion()
}
`,
      errors: [{ line: 3, messageId: 'requireAwait' }],
    },
    {
      code: `
export const test = async ({ Editor }) => {
  Editor.openCompletion().then(() => {})
}
`,
      errors: [{ line: 3, messageId: 'requireAwait' }],
    },
  ],
  valid: [
    `
export const test = async ({ EditorCompletion, expect, Locator }) => {
  await EditorCompletion.handlePointerdown(10, 80)
  const token = Locator('.Token')
  await expect(token).toHaveText('test')
}
`,
    `
export const test = async ({ Editor }) => {
  void Editor.openCompletion()
}
`,
    `
export const test = async ({ Editor }) => {
  const promise = Editor.openCompletion()
  await promise
}
`,
    `
export const test = async ({ Editor }) => {
  await Promise.all([Editor.openCompletion(), Editor.openCompletion()])
}
`,
    `
export const test = async ({ expect, Locator }) => {
  Locator('.Token')
  expect(Locator('.Token'))
}
`,
    `
export const test = async ({ Editor }) => {
  const items = ['a', 'b']
  items.push('c')
  console.log(items)
  JSON.stringify(items)
  Object.freeze(items)
  await Editor.openCompletion()
}
`,
    `
export const test = async ({ Editor }) => {
  const helper = {
    run() {},
  }
  helper.run()
  await Editor.openCompletion()
}
`,
    `
export const test = async ({ Editor }) => {
  const openCompletion = async (Editor) => {
    await Editor.openCompletion()
  }
  await openCompletion(Editor)
}
`,
    `
const setup = ({ Editor }) => {
  Editor.openCompletion()
}

export const test = async ({ Editor }) => {
  await Editor.openCompletion()
}
`,
    `
export const name = 'editor.open-completion'
Editor.openCompletion()
`,
  ],
})
