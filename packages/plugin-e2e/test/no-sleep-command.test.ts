import { RuleTester } from 'eslint'
import * as rule from '../src/rules/no-sleep-command.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

ruleTester.run('no-sleep-command', rule, {
  invalid: [
    {
      code: `
export const test = async ({ Command }) => {
  await Command.execute('Timeout.sleep', 500)
}
`,
      errors: [{ messageId: 'noSleepCommand' }],
    },
    {
      code: `
export const test = async (api) => {
  await api.Command.execute("Timeout.sleep", 100)
}
`,
      errors: [{ messageId: 'noSleepCommand' }],
    },
    {
      code: 'await Command.execute(`Timeout.sleep`, 100)',
      errors: [{ messageId: 'noSleepCommand' }],
    },
  ],
  valid: [
    {
      code: `await Command.execute('Editor.undo')`,
    },
    {
      code: `await Command.execute('Editor.waitForDiagnostics')`,
    },
    {
      code: `await Other.execute('Timeout.sleep', 100)`,
    },
    {
      code: `await Command.executeExtensionCommand('Timeout.sleep', 100)`,
    },
    {
      code: `await Command.execute(commandId, 100)`,
    },
    {
      code: 'await Command.execute(`Timeout.${name}`, 100)',
    },
    {
      code: `await Command['execute']('Timeout.sleep', 100)`,
    },
  ],
})
