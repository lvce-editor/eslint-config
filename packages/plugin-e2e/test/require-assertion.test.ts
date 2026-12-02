import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/require-assertion.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('require-assertion', rule, {
  invalid: [
    {
      code: `
export const test = async ({ Explorer }) => {
  await Explorer.focusIndex(0)
  await Explorer.newFile()
}
`,
      errors: [{ messageId: 'requireAssertion' }],
    },
    {
      code: `
export const skip = 1

export const test: Test = async () => {
  // Deferred: folder copy name collisions are not handled yet.
}
`,
      errors: [{ messageId: 'emptyTest' }],
    },
    {
      code: `export const test = async () => {}`,
      errors: [{ messageId: 'emptyTest' }],
    },
    {
      code: `
export async function test({ Editor }) {
  await Editor.type('a')
}
`,
      errors: [{ messageId: 'requireAssertion' }],
    },
    {
      code: `export const test = async ({ Editor }) => Editor.type('a')`,
      errors: [{ messageId: 'requireAssertion' }],
    },
    {
      code: `
export const test = (async ({ Editor }) => {
  await Editor.type('a')
}) as Test
`,
      errors: [{ messageId: 'requireAssertion' }],
    },
    {
      code: `
export const test = async ({ Editor }) => {
  await Editor.type('a')
  await expectation()
  await asserted()
}
`,
      errors: [{ messageId: 'requireAssertion' }],
    },
    {
      code: `
export const test = async ({ About, expect, Locator }) => {
  await openAbout({ About, expect, Locator })
}
`,
      errors: [{ messageId: 'requireAssertion' }],
    },
  ],
  valid: [
    {
      code: `
export const test = async ({ About, expect, KeyBoard, Locator }) => {
  const dialogContent = await openAbout({ About, expect, Locator })
  await pressEscapeUntilHidden(KeyBoard, expect, dialogContent)
}
`,
    },
    {
      code: `
export const test = async ({ ExtensionDetail, FileSystem }) => {
  await ExtensionDetail.selectChangelog()
  const log = await FileSystem.readFile('memfs:///extension-detail-output.txt')
  if (!log.includes('Failed to load Changelog content')) {
    throw new Error('Expected the changelog failure in the output log')
  }
}
`,
    },
    {
      code: `
export const test: Test = async ({ expect, Locator }) => {
  await expect(Locator('.TreeItem')).toHaveCount(3)
}
`,
    },
    {
      code: `
export const test = async ({ ClipBoard, ContextMenu }) => {
  await ContextMenu.selectItem('Copy Path')
  await ClipBoard.shouldHaveText('/a/b.txt')
}
`,
    },
    {
      code: `
export const test = async (api) => {
  const dialogContent = await openAbout(api)
  try {
    await assertAboutContent(api, dialogContent)
  } finally {
    await closeAbout(api)
  }
}
`,
    },
    {
      code: `
export const test = async ({ Editor }) => {
  await Editor.type('a')
  await Editor.shouldHaveText('a')
}
`,
    },
    {
      code: `
export const test = async ({ About, expect, Locator }) => {
  const dialogContent = await openAbout({ About, expect, Locator })
  await getCloseButton(dialogContent).click()
  await waitForHidden(expect, dialogContent)
}
`,
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  await Promise.all(['a', 'b'].map(async (name) => {
    await expect(Locator(\`[name="\${name}"]\`)).toBeVisible()
  }))
}
`,
    },
    {
      code: `
export const test = async ({ Editor }) => {
  await Editor.type('a')
  await checkEditorContent('a')
}
`,
      options: [{ assertionFunctions: ['checkEditorContent'] }],
    },
    {
      code: `
export const test = createActivationEventValidationTest({
  index: 11,
  value: 'onLanguage:typescript',
})
`,
    },
    {
      code: `
const test = async () => {}
export const name = 'helper'
`,
    },
    {
      code: `
export const setup = async ({ Editor }) => {
  await Editor.type('a')
}
`,
    },
    {
      code: `export const test = async ({ expect, Locator }) => expect(Locator('.Editor')).toBeVisible()`,
    },
  ],
})
