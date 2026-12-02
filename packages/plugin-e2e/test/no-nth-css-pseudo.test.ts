import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-nth-css-pseudo.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

ruleTester.run('no-nth-css-pseudo', rule, {
  invalid: [
    {
      code: `const entry = Locator('.AdditionalDetailsEntry:nth-of-type(1)')`,
      errors: [{ messageId: 'noNthCssPseudo' }],
    },
    {
      code: `const row = Locator('.EditorRow:nth-child(2)')`,
      errors: [{ messageId: 'noNthCssPseudo' }],
    },
    {
      code: `const row = Locator('.EditorRow:nth-last-child(1)')`,
      errors: [{ messageId: 'noNthCssPseudo' }],
    },
    {
      code: `const tab = Locator('.MainTab:nth-last-of-type(1)')`,
      errors: [{ messageId: 'noNthCssPseudo' }],
    },
    {
      code: 'const row = Locator(`.EditorRow:nth-child(${index})`)',
      errors: [{ messageId: 'noNthCssPseudo' }],
    },
    {
      code: `const cell = table.locator('tr:nth-child(2) td')`,
      errors: [{ messageId: 'noNthCssPseudo' }],
    },
  ],
  valid: [
    {
      code: `const secondRow = Locator('.EditorRow').nth(1)`,
    },
    {
      code: `const entry = Locator('.AdditionalDetailsEntry')`,
    },
    {
      code: `const row = Locator('.EditorRow', { hasText: ':nth-child(2)' })`,
    },
    {
      code: `const css = getRule('.EditorRow:nth-child(2)')`,
    },
    {
      code: `const row = Locator('.EditorRow:first-child')`,
    },
  ],
})
