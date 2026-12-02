import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-first-last.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

ruleTester.run('no-first-last', rule, {
  invalid: [
    {
      code: `const dialogContent = Locator('.DialogContent').first()`,
      errors: [{ data: { method: 'first' }, messageId: 'noFirstLast' }],
    },
    {
      code: `const lastTab = Locator('.MainTab').last()`,
      errors: [{ data: { method: 'last' }, messageId: 'noFirstLast' }],
    },
    {
      code: `
const treeItems = Locator('.TreeItem')
const firstItem = treeItems.first()
`,
      errors: [{ messageId: 'noFirstLast' }],
    },
    {
      code: `await expect(Locator('.Tab').first()).toBeVisible()`,
      errors: [{ messageId: 'noFirstLast' }],
    },
  ],
  valid: [
    {
      code: `const secondItem = Locator('.TreeItem').nth(1)`,
    },
    {
      code: `const dialogContent = Locator('.DialogContent')`,
    },
    {
      code: `const value = list.first(2)`,
    },
    {
      code: `const value = list['first']()`,
    },
    {
      code: `const value = first()`,
    },
  ],
})
