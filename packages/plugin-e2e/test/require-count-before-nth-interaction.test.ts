import { RuleTester } from 'eslint'
import * as rule from '../src/rules/require-count-before-nth-interaction.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

ruleTester.run('require-count-before-nth-interaction', rule, {
  invalid: [
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const items = Locator('.QuickPickItem')
  const secondItem = items.nth(1)
  await secondItem.click()
  await expect(secondItem).toHaveClass('Selected')
}
`,
      errors: [
        {
          data: { base: 'items', index: '1' },
          messageId: 'requireCountBeforeNthInteraction',
        },
      ],
    },
    {
      code: `
export const test = async ({ Locator }) => {
  await Locator('.EditorRow').nth(0).click()
}
`,
      errors: [{ data: { base: "Locator('.EditorRow')", index: '0' }, messageId: 'requireCountBeforeNthInteraction' }],
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const items = Locator('.QuickPickItem')
  const removeButton = items.nth(0).locator('.QuickPickItemRemove')
  await removeButton.hover()
  await expect(removeButton).toBeVisible()
}
`,
      errors: [{ messageId: 'requireCountBeforeNthInteraction' }],
    },
    {
      code: `
export const test = async ({ Command, Locator }) => {
  const tabs = Locator('.MainTab')
  await Command.execute('TestFrameWork.performAction', tabs.nth(2), 'dispatchEvent', { type: 'mousedown' })
}
`,
      errors: [{ data: { base: 'tabs', index: '2' }, messageId: 'requireCountBeforeNthInteraction' }],
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const items = Locator('.Item')
  const otherItems = Locator('.OtherItem')
  await expect(otherItems).toHaveCount(2)
  const firstItem = items.nth(0)
  await firstItem.dblclick()
  await firstItem.press('Enter')
}
`,
      errors: [{ messageId: 'requireCountBeforeNthInteraction' }],
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const items = Locator('.Item')
  const firstItem = items.nth(0)
  await expect(firstItem).toBeHidden()
  await firstItem.click()
}
`,
      errors: [{ messageId: 'requireCountBeforeNthInteraction' }],
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const items = Locator('.Item')
  const firstItem = items.nth(0)
  await firstItem.click()
  await expect(items).toHaveCount(2)
}
`,
      errors: [{ messageId: 'requireCountBeforeNthInteraction' }],
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const buttons = Locator('.ExtensionListItem .ExtensionActionButton')
  const uninstallButton = buttons.nth(1)
  await expect(uninstallButton).toHaveText('Uninstall')
}
`,
      errors: [{ data: { base: 'buttons', index: '1' }, messageId: 'requireCountBeforeNthInteraction' }],
      options: [{ checkAssertions: true }],
    },
  ],
  valid: [
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const items = Locator('.QuickPickItem')
  await expect(items).toHaveCount(2)
  const secondItem = items.nth(1)
  await secondItem.click()
}
`,
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const rows = Locator('.EditorRow')
  await expect(Locator('.EditorRow')).toHaveCount(3)
  await rows.nth(2).click()
}
`,
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const items = Locator('.QuickPickItem')
  const secondItem = items.nth(1)
  await expect(secondItem).toBeVisible()
  await secondItem.click()
}
`,
    },
    {
      code: `
export const test = async ({ Command, Locator }) => {
  const groups = Locator('.EditorGroup')
  const firstGroup = groups.nth(0)
  await Command.execute('TestFrameWork.checkConditionError', 'toHaveJSProperty', firstGroup, { key: 'clientWidth' })
  await Command.execute('TestFrameWork.performAction', firstGroup, 'dispatchEvent', { type: 'mousedown' })
}
`,
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const buttons = Locator('.ExtensionListItem .ExtensionActionButton')
  const uninstallButton = buttons.nth(1)
  await expect(uninstallButton).toHaveText('Uninstall')
}
`,
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const buttons = Locator('.ExtensionListItem .ExtensionActionButton')
  await expect(buttons).toHaveCount(2)
  const uninstallButton = buttons.nth(1)
  await expect(uninstallButton).toHaveText('Uninstall')
}
`,
      options: [{ checkAssertions: true }],
    },
    {
      code: `
export const test = async ({ expect, Locator }) => {
  const items = Locator('.Item')
  const firstItem = items.nth(0)
  await expect(firstItem).toBeFocused()
  await expect(firstItem).toHaveText('a')
}
`,
      options: [{ checkAssertions: true }],
    },
    {
      code: `
const helper = async (Locator) => {
  await Locator('.Item').nth(0).click()
}
`,
    },
  ],
})
