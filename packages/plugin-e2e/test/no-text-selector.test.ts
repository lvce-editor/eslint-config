import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-text-selector.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

ruleTester.run('no-text-selector', rule, {
  invalid: [
    {
      code: `const file1 = Locator('text=file1.txt')`,
      errors: [{ messageId: 'noTextSelector' }],
    },
    {
      code: `const file1 = Locator("text=file1.txt")`,
      errors: [{ messageId: 'noTextSelector' }],
    },
    {
      code: 'const file = Locator(`text=${fileName}`)',
      errors: [{ messageId: 'noTextSelector' }],
    },
    {
      code: `const item = dialog.locator('text=Ok')`,
      errors: [{ messageId: 'noTextSelector' }],
    },
    {
      code: `const item = Locator('.TreeItem >> text=file1.txt')`,
      errors: [{ messageId: 'noTextSelector' }],
    },
    {
      code: `const item = api.Locator(' text=file1.txt')`,
      errors: [{ messageId: 'noTextSelector' }],
    },
  ],
  valid: [
    {
      code: `const file1 = Locator('.TreeItem[aria-label="file1.txt"]')`,
    },
    {
      code: `const row = Locator('.EditorRow', { hasText: 'text=1' })`,
    },
    {
      code: `const input = Locator('input[type="text"]')`,
    },
    {
      code: `const input = Locator('[data-context=text]')`,
    },
    {
      code: `const label = getLabel('text=file1.txt')`,
    },
    {
      code: `const file = Locator(selector)`,
    },
  ],
})
