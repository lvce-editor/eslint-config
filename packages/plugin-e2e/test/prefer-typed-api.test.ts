import { RuleTester } from 'eslint'
import { fileURLToPath } from 'node:url'
import tseslint from 'typescript-eslint'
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

const fixtureRoot = fileURLToPath(new URL('../fixtures/', import.meta.url))
const filename = fileURLToPath(new URL('../fixtures/input.ts', import.meta.url))
const typedRuleTester = new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: {
      // Each test supplies different contents for the same fixture filename.
      disallowAutomaticSingleRunInference: true,
      project: './tsconfig.json',
      tsconfigRootDir: fixtureRoot,
    },
  },
})

// The test API as an older, pinned @lvce-editor/test-with-playwright types it. Unlike the generated method table it has no `Main`
// namespace and no `Workspace.setUri`, and `Explorer.handleClick` and `Panel.open` take other parameters.
const pinnedApi = `
interface CommandApi {
  readonly execute: <T = any>(id: string, ...args: readonly any[]) => Promise<T>
}
interface ComponentInfo {
  readonly moduleId: string
  readonly uid: number
}
interface ComponentStateApi {
  readonly getComponents: () => Promise<readonly ComponentInfo[]>
  readonly getState: <T = unknown>(uid: number) => Promise<T>
}
interface ContextMenuApi {
  readonly show2: (uid: number, menuId: number, x: number, y: number, ...args: readonly unknown[]) => Promise<void>
}
interface ExplorerApi {
  readonly focusIndex: (index: number, focus?: boolean) => Promise<void>
  readonly handleClick: (index: number, button: number) => Promise<void>
}
interface PanelApi {
  readonly open: (id: number) => Promise<void>
}
interface WorkspaceApi {
  readonly setPath: (path: string) => Promise<void>
}
interface TestApi {
  readonly Command: CommandApi
  readonly ComponentState: ComponentStateApi
  readonly ContextMenu: ContextMenuApi
  readonly Explorer: ExplorerApi
  readonly Panel: PanelApi
  readonly Workspace: WorkspaceApi
}
interface LooseApi {
  readonly Command: CommandApi
  readonly Workspace: any
}
type Test = (api: TestApi) => Promise<void>
declare const tmpDir: string
declare const uid: number
declare const args: readonly unknown[]
`

const pinned = (code: string): string => `${pinnedApi}${code}`

typedRuleTester.run('prefer-typed-api with the installed test API types', rule, {
  invalid: [
    {
      // The installed version types the method; the namespace is added to the parameter.
      code: pinned(`
export const test: Test = async ({ Command }) => {
  await Command.execute('Explorer.focusIndex', 1)
}
`),
      errors: [{ data: { commandId: 'Explorer.focusIndex', method: 'focusIndex', namespace: 'Explorer' }, messageId: 'preferTypedApi' }],
      filename,
      output: pinned(`
export const test: Test = async ({ Explorer }) => {
  await Explorer.focusIndex(1)
}
`),
    },
    {
      // Only the call that the installed version types is reported, so `Command` stays.
      code: pinned(`
export const test: Test = async ({ Command, Workspace }) => {
  await Workspace.setPath(tmpDir)
  await Command.execute('Workspace.setUri', tmpDir)
  await Command.execute('Main.splitRight')
  await Command.execute('Explorer.focusIndex', 1)
}
`),
      errors: [{ data: { commandId: 'Explorer.focusIndex', method: 'focusIndex', namespace: 'Explorer' }, messageId: 'preferTypedApi' }],
      filename,
      output: pinned(`
export const test: Test = async ({ Command, Explorer, Workspace }) => {
  await Workspace.setPath(tmpDir)
  await Command.execute('Workspace.setUri', tmpDir)
  await Command.execute('Main.splitRight')
  await Explorer.focusIndex(1)
}
`),
    },
    {
      code: pinned(`
export const test: Test = async (api) => {
  await api.Command.execute('Explorer.focusIndex', 1)
  await api.Command.execute('Workspace.setUri', tmpDir)
}
`),
      errors: [{ messageId: 'preferTypedApi' }],
      filename,
      output: pinned(`
export const test: Test = async (api) => {
  await api.Explorer.focusIndex(1)
  await api.Command.execute('Workspace.setUri', tmpDir)
}
`),
    },
    {
      code: pinned(`
export const test = async ({ Command }: TestApi): Promise<void> => {
  await Command.execute('ContextMenu.show2', uid, 1, 0, 0, ...args)
}
`),
      errors: [{ messageId: 'preferTypedApi' }],
      filename,
      output: pinned(`
export const test = async ({ ContextMenu }: TestApi): Promise<void> => {
  await ContextMenu.show2(uid, 1, 0, 0, ...args)
}
`),
    },
    {
      // The value of an untyped `Command.execute` call can be anything, also what the method returns.
      code: pinned(`
export const test: Test = async ({ Command }) => {
  const state = await Command.execute('ComponentState.getState', uid)
  const components = await Command.execute<readonly { readonly uid: number }[]>('ComponentState.getComponents')
}
`),
      errors: [{ messageId: 'preferTypedApi' }, { messageId: 'preferTypedApi' }],
      filename,
      output: pinned(`
export const test: Test = async ({ ComponentState }) => {
  const state = await ComponentState.getState(uid)
  const components = await ComponentState.getComponents()
}
`),
    },
    {
      // Fallback to the method table: the test API is typed as any.
      code: pinned(`
export const test = async ({ Command }: any): Promise<void> => {
  await Command.execute('Workspace.setUri', tmpDir)
}
`),
      errors: [{ data: { commandId: 'Workspace.setUri', method: 'setUri', namespace: 'Workspace' }, messageId: 'preferTypedApi' }],
      filename,
      output: pinned(`
export const test = async ({ Workspace }: any): Promise<void> => {
  await Workspace.setUri(tmpDir)
}
`),
    },
    {
      // Fallback: the test function has no type.
      code: pinned(`
export const test = async ({ Command, Explorer }) => {
  await Command.execute('Workspace.setUri', tmpDir)
  await Explorer.focusIndex(1)
}
`),
      errors: [{ messageId: 'preferTypedApi' }],
      filename,
      output: pinned(`
export const test = async ({ Explorer, Workspace }) => {
  await Workspace.setUri(tmpDir)
  await Explorer.focusIndex(1)
}
`),
    },
    {
      // Fallback: the package that declares `Test` is not installed.
      code: `
import type { Test } from '@lvce-editor/not-installed'
export const test: Test = async ({ Command }) => {
  await Command.execute('Workspace.setUri', 'memfs:///workspace')
}
`,
      errors: [{ messageId: 'preferTypedApi' }],
      filename,
      output: `
import type { Test } from '@lvce-editor/not-installed'
export const test: Test = async ({ Workspace }) => {
  await Workspace.setUri('memfs:///workspace')
}
`,
    },
    {
      code: pinned(`
export const test = async (api: any): Promise<void> => {
  await api.Command.execute('Workspace.setUri', tmpDir)
}
`),
      errors: [{ messageId: 'preferTypedApi' }],
      filename,
      output: pinned(`
export const test = async (api: any): Promise<void> => {
  await api.Workspace.setUri(tmpDir)
}
`),
    },
    {
      // Fallback: the namespace itself is typed as any.
      code: pinned(`
export const test = async ({ Command }: LooseApi): Promise<void> => {
  await Command.execute('Workspace.setUri', tmpDir)
}
`),
      errors: [{ messageId: 'preferTypedApi' }],
      filename,
      output: pinned(`
export const test = async ({ Workspace }: LooseApi): Promise<void> => {
  await Workspace.setUri(tmpDir)
}
`),
    },
    {
      // Fallback: `Command` is passed on its own, so there is no test API object to look the method up on.
      code: pinned(`
export const setWorkspace = async (Command: TestApi['Command']): Promise<void> => {
  await Command.execute('Workspace.setUri', tmpDir)
}
`),
      errors: [{ messageId: 'preferTypedApi' }],
      filename,
      output: null,
    },
  ],
  valid: [
    {
      // The installed version has the namespace, but not the method.
      code: pinned(`export const test: Test = async ({ Command, Workspace }) => { await Command.execute('Workspace.setUri', tmpDir) }`),
      filename,
    },
    {
      // The installed version does not have the namespace.
      code: pinned(`export const test: Test = async ({ Command }) => { await Command.execute('Main.splitRight') }`),
      filename,
    },
    {
      code: pinned(`export const test: Test = async (api) => { await api.Command.execute('Workspace.setUri', tmpDir) }`),
      filename,
    },
    {
      code: pinned(`export const test: Test = async (api) => { const { Command } = api; await Command.execute('Workspace.setUri', tmpDir) }`),
      filename,
    },
    {
      code: pinned(`export const test = async ({ Command }: TestApi): Promise<void> => { await Command.execute('Main.splitRight') }`),
      filename,
    },
    {
      // A helper that only receives part of the test API cannot call the other namespaces.
      code: pinned(
        `export const focus = async ({ Command }: Pick<TestApi, 'Command'>): Promise<void> => { await Command.execute('Explorer.focusIndex', 1) }`,
      ),
      filename,
    },
    {
      // The installed method takes another number of arguments.
      code: pinned(`export const test: Test = async ({ Command }) => { await Command.execute('Explorer.handleClick', 0) }`),
      filename,
    },
    {
      // The installed method takes another type of argument.
      code: pinned(`export const test: Test = async ({ Command }) => { await Command.execute('Layout.showPanel', 'Output') }`),
      filename,
    },
    {
      // The installed method does not return what the call is typed to return.
      code: pinned(
        `export const test: Test = async ({ Command }) => { const state = await Command.execute<{ readonly mode: string }>('ComponentState.getState', uid) }`,
      ),
      filename,
    },
    {
      // Still decided by the method table: not a method that only forwards its parameters.
      code: pinned(`export const test: Test = async ({ Command }) => { await Command.execute('Explorer.focusIndex') }`),
      filename,
    },
  ],
})
