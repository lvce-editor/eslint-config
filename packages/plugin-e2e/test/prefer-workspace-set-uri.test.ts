import { RuleTester } from 'eslint'
import * as rule from '../src/rules/prefer-workspace-set-uri.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

ruleTester.run('prefer-workspace-set-uri', rule, {
  invalid: [
    {
      code: 'export const test = async ({ Workspace }) => { await Workspace.setPath(workspacePath) }',
      errors: [{ messageId: 'preferWorkspaceSetUri' }],
    },
    {
      code: 'await Workspace["setPath"](workspacePath)',
      errors: [{ messageId: 'preferWorkspaceSetUri' }],
    },
    {
      code: 'await Workspace?.setPath(workspacePath)',
      errors: [{ messageId: 'preferWorkspaceSetUri' }],
    },
  ],
  valid: [
    'export const test = async ({ Workspace }) => { await Workspace.setUri(workspaceUri) }',
    'await Other.setPath(workspacePath)',
    'await Workspace[setPath](workspacePath)',
  ],
})
