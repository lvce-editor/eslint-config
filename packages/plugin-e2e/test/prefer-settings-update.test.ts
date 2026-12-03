import { RuleTester } from 'eslint'
import * as rule from '../src/rules/prefer-settings-update.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

ruleTester.run('prefer-settings-update', rule, {
  invalid: [
    {
      code: `
export const test = async ({ Command, Settings }) => {
  await Command.execute('Preferences.update', { 'editor.diagnostics': true })
}
`,
      errors: [{ messageId: 'preferSettingsUpdate' }],
      output: `
export const test = async ({ Command, Settings }) => {
  await Settings.update({ 'editor.diagnostics': true })
}
`,
    },
    {
      code: `
export const test = async (api) => {
  await api.Command.execute('Preferences.update', settings)
}
`,
      errors: [{ messageId: 'preferSettingsUpdate' }],
      output: `
export const test = async (api) => {
  await api.Settings.update(settings)
}
`,
    },
    {
      code: `
export const test = async ({ Command }) => {
  await Command.execute('Preferences.update', { 'editor.fontSize': 14 })
}
`,
      errors: [{ messageId: 'preferSettingsUpdate' }],
      output: null,
    },
    {
      code: `
export const test = async ({ Command, Settings }) => {
  await Command.execute('Preferences.update', first, second)
}
`,
      errors: [{ messageId: 'preferSettingsUpdate' }],
      output: null,
    },
    {
      code: `
export const test = async ({ Command, Settings }) => {
  await Command.execute('Preferences.update', ...args)
}
`,
      errors: [{ messageId: 'preferSettingsUpdate' }],
      output: null,
    },
    {
      code: `
import { Settings } from './settings.ts'
await Command.execute("Preferences.update", settings)
`,
      errors: [{ messageId: 'preferSettingsUpdate' }],
      output: `
import { Settings } from './settings.ts'
await Settings.update(settings)
`,
    },
  ],
  valid: [
    {
      code: `await Settings.update({ 'editor.diagnostics': true })`,
    },
    {
      code: `await Command.execute('Editor.undo')`,
    },
    {
      code: `await Command.execute(commandId, settings)`,
    },
    {
      code: `await Other.execute('Preferences.update', settings)`,
    },
  ],
})
