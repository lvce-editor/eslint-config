import { RuleTester } from 'eslint'
import * as rule from '../src/rules/states-import-matches-module.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
})

const mismatch = (alias: string, expected: string, source: string): { readonly data: Record<string, string>; readonly messageId: string } => {
  return {
    data: {
      alias,
      expected,
      source,
    },
    messageId: 'mismatch',
  }
}

ruleTester.run('states-import-matches-module', rule, {
  invalid: [
    {
      code: `
import * as ApplyRender from '../ApplyRender/ApplyRender.ts'
import * as FindWidgetStates from '../CompletionStates/CompletionStates.ts'

export const render2 = (uid, diffResult) => {
  const { newState, oldState } = FindWidgetStates.get(uid)
  FindWidgetStates.set(uid, newState, newState)
  const commands = ApplyRender.applyRender(oldState, newState, diffResult)
  return commands
}
`,
      errors: [mismatch('FindWidgetStates', 'CompletionStates', '../CompletionStates/CompletionStates.ts')],
      output: `
import * as ApplyRender from '../ApplyRender/ApplyRender.ts'
import * as CompletionStates from '../CompletionStates/CompletionStates.ts'

export const render2 = (uid, diffResult) => {
  const { newState, oldState } = CompletionStates.get(uid)
  CompletionStates.set(uid, newState, newState)
  const commands = ApplyRender.applyRender(oldState, newState, diffResult)
  return commands
}
`,
    },
    {
      code: `
import * as SourceControlStates from './MainAreaStates.js'
export const get = (uid) => SourceControlStates.get(uid)
`,
      errors: [mismatch('SourceControlStates', 'MainAreaStates', './MainAreaStates.js')],
      output: `
import * as MainAreaStates from './MainAreaStates.js'
export const get = (uid) => MainAreaStates.get(uid)
`,
    },
    {
      code: `
import * as ExplorerStates from '../OutputStates/index.ts'
ExplorerStates.get(1)
`,
      errors: [mismatch('ExplorerStates', 'OutputStates', '../OutputStates/index.ts')],
      output: `
import * as OutputStates from '../OutputStates/index.ts'
OutputStates.get(1)
`,
    },
    {
      code: `
import * as FindWidgetStates from '../HoverStates/HoverStates.ts'
const inner = (FindWidgetStates) => FindWidgetStates.length
export const commandMap = { FindWidgetStates, get: FindWidgetStates.get }
export { FindWidgetStates }
export { FindWidgetStates as States }
`,
      errors: [mismatch('FindWidgetStates', 'HoverStates', '../HoverStates/HoverStates.ts')],
      output: `
import * as HoverStates from '../HoverStates/HoverStates.ts'
const inner = (FindWidgetStates) => FindWidgetStates.length
export const commandMap = { FindWidgetStates: HoverStates, get: HoverStates.get }
export { HoverStates as FindWidgetStates }
export { HoverStates as States }
`,
    },
    {
      code: `
import * as FindWidgetStates from '../CompletionStates/CompletionStates.ts'
import * as CompletionStates from '../Other/Other.ts'
FindWidgetStates.get(1)
`,
      errors: [mismatch('FindWidgetStates', 'CompletionStates', '../CompletionStates/CompletionStates.ts')],
      output: null,
    },
    {
      code: `
import * as FindWidgetStates from '../CompletionStates/CompletionStates.ts'
export const get = (uid) => {
  const CompletionStates = FindWidgetStates.get(uid)
  return CompletionStates
}
`,
      errors: [mismatch('FindWidgetStates', 'CompletionStates', '../CompletionStates/CompletionStates.ts')],
      output: null,
    },
    {
      code: `
import * as FindWidgetStates from '../CompletionStates/CompletionStates.ts'
export const get = (uid) => FindWidgetStates.get(uid) ?? CompletionStates
`,
      errors: [mismatch('FindWidgetStates', 'CompletionStates', '../CompletionStates/CompletionStates.ts')],
      output: null,
    },
    {
      code: `
import * as MenuRegistry from '../ViewRegistry/ViewRegistry.ts'
MenuRegistry.get(1)
`,
      errors: [mismatch('MenuRegistry', 'ViewRegistry', '../ViewRegistry/ViewRegistry.ts')],
      options: [{ suffixes: ['Registry'] }],
      output: `
import * as ViewRegistry from '../ViewRegistry/ViewRegistry.ts'
ViewRegistry.get(1)
`,
    },
  ],
  valid: [
    `
import * as CompletionStates from '../CompletionStates/CompletionStates.ts'
export const render2 = (uid) => {
  const { newState } = CompletionStates.get(uid)
  CompletionStates.set(uid, newState, newState)
}
`,
    `import * as CompletionStates from './CompletionStates.ts'`,
    `import * as CompletionStates from '../CompletionStates/index.ts'`,
    `import * as ParentIpc from '../MainProcess/MainProcess.ts'`,
    `import * as Editors from '../EditorStates/EditorStates.ts'`,
    `import * as WrapCommand from '../HoverStates/HoverStates.ts'`,
    `import * as States from '../PreviewStates/PreviewStates.ts'`,
    `import * as EditorState from '../EditorStates/EditorStates.ts'`,
    `import * as PullRequestViewStates from '../PullRequestViewState/PullRequestViewState.ts'`,
    `import * as UiStrings from '../DateUiStrings/DateUiStrings.ts'`,
    `import * as I18nString from '../I18NString/I18NString.ts'`,
    `import * as States from '@lvce-editor/viewlet-registry'`,
    `import * as FindWidgetStates from 'completion-states/CompletionStates.ts'`,
    `import { get as FindWidgetStates } from '../CompletionStates/CompletionStates.ts'`,
    `import FindWidgetStates from '../CompletionStates/CompletionStates.ts'`,
    `import FindWidgetStates, * as CompletionStates from '../CompletionStates/CompletionStates.ts'`,
    `import * as FindWidgetStates from '../completion-states/completion-states.ts'`,
    {
      code: `import * as FindWidgetStates from '../CompletionStates/CompletionStates.ts'`,
      options: [{ suffixes: ['Registry'] }],
    },
  ],
})
