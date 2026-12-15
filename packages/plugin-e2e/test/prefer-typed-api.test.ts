import { RuleTester } from 'eslint'
import * as rule from '../src/rules/prefer-typed-api.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

ruleTester.run('prefer-typed-api', rule, {
  invalid: [
    {
      code: `
export const test = async ({ Command, Explorer }) => {
  await Command.execute('Explorer.focusIndex', 1)
  await Command.execute('Explorer.handleClickCurrent')
}
`,
      errors: [
        {
          data: { commandId: 'Explorer.focusIndex', method: 'focusIndex', namespace: 'Explorer' },
          messageId: 'preferTypedApi',
        },
        { messageId: 'preferTypedApi' },
      ],
      output: `
export const test = async ({ Explorer }) => {
  await Explorer.focusIndex(1)
  await Explorer.clickCurrent()
}
`,
    },
    {
      code: `
export const test = async ({ Command, Explorer }) => {
  await Command.execute('Explorer.focusIndex', 1)
  await Command.execute('Explorer.handleClickCurrent', extra)
}
`,
      errors: [{ messageId: 'preferTypedApi' }],
      output: `
export const test = async ({ Command, Explorer }) => {
  await Explorer.focusIndex(1)
  await Command.execute('Explorer.handleClickCurrent', extra)
}
`,
    },
    {
      code: `
export const test = async ({ Command, FileSystem, Workspace }) => {
  await Command.execute('Explorer.handleClick', 0)
  await Command.execute('Layout.showPanel', 'Output')
}
`,
      errors: [{ messageId: 'preferTypedApi' }, { messageId: 'preferTypedApi' }],
      output: `
export const test = async ({ Explorer, FileSystem, Panel, Workspace }) => {
  await Explorer.handleClick(0)
  await Panel.open('Output')
}
`,
    },
    {
      code: `
export const test = async ({
  Command,
  Main,
}) => {
  await Command.execute('Explorer.focusIndex', 0)
  await Command.execute('Main.splitRight')
}
`,
      errors: [{ messageId: 'preferTypedApi' }, { messageId: 'preferTypedApi' }],
      output: `
export const test = async ({
  Explorer,
  Main,
}) => {
  await Explorer.focusIndex(0)
  await Main.splitRight()
}
`,
    },
    {
      code: `
export const test = async (api) => {
  await api.Command.execute('Main.openUri', uri)
}
`,
      errors: [{ messageId: 'preferTypedApi' }],
      output: `
export const test = async (api) => {
  await api.Main.openUri(uri)
}
`,
    },
    {
      code: `
export const test = async ({ Command, Editor }) => {
  await Command.execute('ContextMenu.show2', uid, menuId, x, y, ...args)
}
`,
      errors: [{ data: { commandId: 'ContextMenu.show2', method: 'show2', namespace: 'ContextMenu' }, messageId: 'preferTypedApi' }],
      output: `
export const test = async ({ ContextMenu, Editor }) => {
  await ContextMenu.show2(uid, menuId, x, y, ...args)
}
`,
    },
    {
      code: `
export const test = async ({ Command, Explorer }) => {
  const state = await Command.execute('Explorer.saveState')
}
`,
      errors: [{ messageId: 'preferTypedApi' }],
      output: `
export const test = async ({ Explorer }) => {
  const state = await Explorer.saveState()
}
`,
    },
    {
      // No destructured parameter to add the namespace to.
      code: `
export const test = async (api) => {
  const { Command } = api
  await Command.execute('Explorer.focusIndex', 1)
}
`,
      errors: [{ messageId: 'preferTypedApi' }],
      output: null,
    },
    {
      // Adding Explorer would shadow the imported Explorer used below.
      code: `
import { Explorer } from './explorer.ts'
export const test = async ({ Command }) => {
  await Command.execute('Explorer.focusIndex', 1)
  Explorer.check()
}
`,
      errors: [{ messageId: 'preferTypedApi' }],
      output: null,
    },
    {
      code: `
export const test = async ({ Command, Explorer: explorer }) => {
  await Command.execute('Explorer.focusIndex', 1)
}
`,
      errors: [{ messageId: 'preferTypedApi' }],
      output: null,
    },
    {
      code: `
export const test = async ({ Command, /* api */ Main }) => {
  await Command.execute('Explorer.focusIndex', 1)
}
`,
      errors: [{ messageId: 'preferTypedApi' }],
      output: null,
    },
  ],
  valid: [
    // Argument count does not match the method.
    `export const test = async ({ Command, Explorer }) => { await Command.execute('Explorer.focusIndex') }`,
    `export const test = async ({ Command, Explorer }) => { await Command.execute('Explorer.focusIndex', 1, 2) }`,
    `export const test = async ({ Command, Explorer }) => { await Command.execute('Explorer.focusIndex', ...args) }`,
    `export const test = async ({ Command, ContextMenu }) => { await Command.execute('ContextMenu.show2', uid, menuId, x) }`,
    // Main.splitRight() drops the command result.
    `export const test = async ({ Command, Main }) => { const result = await Command.execute('Main.splitRight') }`,
    // No pass-through method for these ids.
    `export const test = async ({ Command }) => { await Command.execute('Explorer.notAMethod') }`,
    `export const test = async ({ Command }) => { await Command.execute('Explorer.focus') }`,
    // Covered by other rules.
    `export const test = async ({ Command }) => { await Command.execute('Preferences.update', settings) }`,
    `export const test = async ({ Command }) => { await Command.execute('ExtensionHost.executeCommand', 'id') }`,
    `export const test = async ({ Command }) => { await Command.execute('Workspace.setPath', path) }`,
    // Not a string literal id, or not Command.execute.
    `export const test = async ({ Command }) => { await Command.execute(commandId) }`,
    `export const test = async ({ Command }) => { await Command.executeExtensionCommand('Explorer.focusIndex', 1) }`,
    `export const test = async ({ Other }) => { await Other.execute('Explorer.focusIndex', 1) }`,
  ],
})
