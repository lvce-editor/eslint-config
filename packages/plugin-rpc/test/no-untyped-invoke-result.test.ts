import { RuleTester } from 'eslint'
import { fileURLToPath } from 'node:url'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-untyped-invoke-result.ts'

const fixtureRoot = fileURLToPath(new URL('../fixtures/', import.meta.url))
const filename = fileURLToPath(new URL('../fixtures/input.ts', import.meta.url))
const ruleTester = new RuleTester({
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

const prelude = `
declare const invoke: (method: string, ...params: readonly unknown[]) => Promise<any>
declare const RendererWorker: {
  readonly getPreference: (key: string) => Promise<any>
  readonly invoke: (method: string, ...params: readonly unknown[]) => Promise<any>
  readonly invokeAndTransfer: (method: string, ...params: readonly unknown[]) => Promise<any>
  readonly readFile: (uri: string) => Promise<string>
}
declare const ApplicationRpc: { readonly invoke: (applicationId: string | undefined, method: string, ...params: readonly any[]) => Promise<any> }
declare const TypedWorker: { readonly invoke: (method: string, ...params: readonly unknown[]) => Promise<string> }
declare const UnknownWorker: { readonly invoke: (method: string, ...params: readonly unknown[]) => Promise<unknown> }
declare const GenericWorker: { readonly invoke: <T>(method: string, ...params: readonly unknown[]) => Promise<T> }
declare const SyncWorker: { readonly invoke: (method: string) => any }
declare const rpc: any
declare const maybeRpc: { readonly invoke: (method: string) => Promise<any> } | undefined
declare const parse: (content: string) => number
declare const log: (value: unknown) => void
declare const anything: (value: any) => void
interface State {
  readonly commands: readonly unknown[]
  readonly uid: number
}
declare const state: State
declare const uri: string
`

const inAsync = (body: string, returnType = 'Promise<unknown>'): string => `${prelude}
export const run = async (): ${returnType} => {
  ${body}
}
`

const error = (name: string, method = 'invoke'): object => ({
  data: { method, name },
  messageId: 'untypedInvokeResult',
})

const patternError = (method = 'invoke'): object => ({
  data: { method },
  messageId: 'untypedInvokeResultPattern',
})

ruleTester.run('no-untyped-invoke-result', rule, {
  invalid: [
    // Property access on the result is unchecked.
    {
      code: inAsync(`
  const content = await RendererWorker.invoke('FileSystem.readFile', uri)
  return content.length`),
      errors: [error('content')],
      filename,
    },
    {
      code: inAsync(`
  const stat = await ApplicationRpc.invoke(undefined, 'FileSystem.stat', uri)
  if (stat?.size <= 10) {
    return 1
  }
  return 2`),
      errors: [error('stat')],
      filename,
    },
    // Bare `invoke` function, for example from `getWidgetInvoke`.
    {
      code: inAsync(`
  const savedState = await invoke('Widget.saveState', 1)
  return savedState.items.map(String)`),
      errors: [error('savedState')],
      filename,
    },
    {
      code: inAsync(`
  const result = await RendererWorker.invokeAndTransfer('Port.create', 1)
  return result.port`),
      errors: [error('result', 'invokeAndTransfer')],
      filename,
    },
    // The RPC itself is `any`.
    {
      code: inAsync(`
  const extension = await rpc.invoke('Extensions.getExtension', 1)
  return extension.id`),
      errors: [error('extension')],
      filename,
    },
    {
      code: inAsync(`
  const value = await maybeRpc?.invoke('a')
  return value.id`),
      errors: [error('value')],
      filename,
    },
    {
      code: inAsync(`
  const value = await rpc['invoke']('a')
  return value.id`),
      errors: [error('value')],
      filename,
    },
    // Truthiness, comparison and template uses do not give the value a type.
    {
      code: inAsync(`
  const hasItems = await RendererWorker.invoke('Completions.hasItems', 1)
  if (hasItems) {
    return 1
  }
  return 2`),
      errors: [error('hasItems')],
      filename,
    },
    {
      code: inAsync(`
  const root = await RendererWorker.invoke('Platform.getRoot')
  return \`\${root}/src\``),
      errors: [error('root')],
      filename,
    },
    // Called as a function.
    {
      code: inAsync(`
  const fn = await RendererWorker.invoke('a')
  return fn()`),
      errors: [error('fn')],
      filename,
    },
    // Passed to an `any` parameter: still unchecked.
    {
      code: inAsync(`
  const value = await RendererWorker.invoke('a')
  anything(value)`),
      errors: [error('value')],
      filename,
    },
    // Returned from a function without a return type: `any` leaks to the callers.
    {
      code: `${prelude}
export const format = async (editor: unknown) => {
  const edits = await RendererWorker.invoke('Format.format', editor)
  return edits
}
`,
      errors: [error('edits')],
      filename,
    },
    {
      code: inAsync(
        `
  const edits = await RendererWorker.invoke('Format.format')
  return edits`,
        'Promise<any>',
      ),
      errors: [error('edits')],
      filename,
    },
    // One typed use does not make the other uses safe.
    {
      code: inAsync(`
  const content = await RendererWorker.invoke('FileSystem.readFile', uri)
  log(content)
  return content.length`),
      errors: [error('content')],
      filename,
    },
    // Stored in an untyped object.
    {
      code: inAsync(`
  const commands = await RendererWorker.invoke('Widget.render2', 1)
  const newState = { ...state, commands }
  return newState`),
      errors: [error('commands')],
      filename,
    },
    // `let` declarations
    {
      code: inAsync(`
  let content = await RendererWorker.invoke('FileSystem.readFile', uri)
  content = content.trim()
  return content`),
      errors: [error('content')],
      filename,
    },
    // Several declarators
    {
      code: inAsync(`
  const a = await RendererWorker.invoke('a'), b: string = await RendererWorker.invoke('b'), c = await RendererWorker.invoke('c')
  return a.x + b + c.y`),
      errors: [error('a'), error('c')],
      filename,
    },
    // Destructuring reads properties of `any`.
    {
      code: inAsync(`
  const { canceled, filePath } = await RendererWorker.invoke('Open.showSaveDialog')
  return canceled ? '' : filePath`),
      errors: [patternError()],
      filename,
    },
    {
      code: inAsync(`
  const [first] = await RendererWorker.invokeAndTransfer('a')
  return first`),
      errors: [patternError('invokeAndTransfer')],
      filename,
    },
    // Destructuring is reported even when the bindings are only used in typed positions.
    {
      code: inAsync(`
  const { content } = await RendererWorker.invoke('a')
  return parse(content)`),
      errors: [patternError()],
      filename,
    },
    // Top-level await
    {
      code: `${prelude}
const config = await RendererWorker.invoke('Config.get')
export const name = config.name
`,
      errors: [error('config')],
      filename,
    },
    // Used in a nested function
    {
      code: inAsync(`
  const items = await RendererWorker.invoke('a')
  return (): number => items.length`),
      errors: [error('items')],
      filename,
    },
    // Forwarded to another invoke call, but also used directly.
    {
      code: inAsync(`
  const diffResult = await RendererWorker.invoke('MainArea.diff2', 1)
  if (diffResult.length === 0) {
    return
  }
  await RendererWorker.invoke('MainArea.render2', 1, diffResult)`),
      errors: [error('diffResult')],
      filename,
    },
    // `invoke` is the callee here, not an argument of an invoke call.
    {
      code: inAsync(`
  const invoke = await RendererWorker.invoke('a')
  return invoke('b')`),
      errors: [error('invoke')],
      filename,
    },
  ],
  valid: [
    // Annotated declarations
    {
      code: inAsync(`
  const content: string = await RendererWorker.invoke('FileSystem.readFile', uri)
  return content.length`),
      filename,
    },
    {
      code: inAsync(`
  let content: string = await RendererWorker.invoke('FileSystem.readFile', uri)
  content = content.trim()
  return content`),
      filename,
    },
    {
      code: inAsync(`
  const value: unknown = await invoke('a')
  return value`),
      filename,
    },
    // An explicit `any` annotation is left to `@typescript-eslint/no-explicit-any`.
    {
      code: inAsync(`
  const value: any = await invoke('a')
  return value.x`),
      filename,
    },
    // Annotated destructuring
    {
      code: inAsync(`
  const { canceled, filePath }: { canceled: boolean; filePath: string } = await RendererWorker.invoke('Open.showSaveDialog')
  return canceled ? '' : filePath`),
      filename,
    },
    {
      code: inAsync(`
  const [first]: readonly string[] = await RendererWorker.invoke('a')
  return first`),
      filename,
    },
    // Typed invoke results
    {
      code: inAsync(`
  const content = await TypedWorker.invoke('FileSystem.readFile', uri)
  return content.length`),
      filename,
    },
    {
      code: inAsync(`
  const content = await UnknownWorker.invoke('FileSystem.readFile', uri)
  return content`),
      filename,
    },
    {
      code: inAsync(`
  const content = await GenericWorker.invoke<string>('FileSystem.readFile', uri)
  return content.length`),
      filename,
    },
    {
      code: inAsync(`
  const { length } = await TypedWorker.invoke('FileSystem.readFile', uri)
  return length`),
      filename,
    },
    // Typed registry methods
    {
      code: inAsync(`
  const content = await RendererWorker.readFile(uri)
  return content.length`),
      filename,
    },
    // Other methods that return `any` are not RPC invoke calls.
    {
      code: inAsync(`
  const preference = await RendererWorker.getPreference('a')
  return preference.x`),
      filename,
    },
    {
      code: inAsync(`
  const value = await rpc.execute('a')
  return value.x`),
      filename,
    },
    {
      code: inAsync(`
  const value = JSON.parse('1')
  return value.x`),
      filename,
    },
    // Unused results
    {
      code: inAsync(`
  await RendererWorker.invoke('Viewlet.requestRender', 1)`),
      filename,
    },
    {
      code: inAsync(`
  void RendererWorker.invoke('Viewlet.requestRender', 1)`),
      filename,
    },
    // Returned directly
    {
      code: inAsync(
        `
  return RendererWorker.invoke('FileSystem.readFile', uri)`,
        'Promise<string>',
      ),
      filename,
    },
    {
      code: inAsync(
        `
  return await RendererWorker.invoke('FileSystem.readFile', uri)`,
        'Promise<string>',
      ),
      filename,
    },
    // Casts are a type statement by the author.
    {
      code: inAsync(`
  const content = (await RendererWorker.invoke('FileSystem.readFile', uri)) as string
  return content.length`),
      filename,
    },
    {
      code: inAsync(`
  const content = <string>await RendererWorker.invoke('FileSystem.readFile', uri)
  return content.length`),
      filename,
    },
    {
      code: inAsync(`
  const content = await (RendererWorker.invoke('FileSystem.readFile', uri) as Promise<string>)
  return content.length`),
      filename,
    },
    {
      code: inAsync(`
  const content = await RendererWorker.invoke('FileSystem.readFile', uri)
  return (content as string).length`),
      filename,
    },
    // The promise is not awaited: `Promise<any>` is not `any`.
    {
      code: inAsync(`
  const promise = RendererWorker.invoke('FileSystem.readFile', uri)
  const [content] = await Promise.all([promise])
  return content`),
      filename,
    },
    // Not a variable declaration
    {
      code: inAsync(`
  let content: string
  content = await RendererWorker.invoke('FileSystem.readFile', uri)
  return content`),
      filename,
    },
    {
      code: inAsync(`
  return { content: await RendererWorker.invoke('FileSystem.readFile', uri) }`),
      filename,
    },
    // Not the direct initializer
    {
      code: inAsync(`
  const items = (await RendererWorker.invoke('a')) || []
  return items`),
      filename,
    },
    // Returned from a function with a return type: the return type is the type statement.
    {
      code: inAsync(
        `
  const html = await RendererWorker.invoke('Markdown.renderMarkdown', '')
  return html`,
        'Promise<string>',
      ),
      filename,
    },
    {
      code: `${prelude}
export async function getRoot(): Promise<string> {
  const root = await RendererWorker.invoke('Workspace.getPath')
  return root
}
`,
      filename,
    },
    // Passed to a typed parameter
    {
      code: inAsync(`
  const content = await RendererWorker.invoke('FileSystem.readFile', uri)
  return parse(content)`),
      filename,
    },
    // Passed to an `unknown` parameter: nothing can be done with it unchecked.
    {
      code: inAsync(`
  const content = await RendererWorker.invoke('FileSystem.readFile', uri)
  log(content)`),
      filename,
    },
    // Stored in a typed object
    {
      code: inAsync(
        `
  const commands = await RendererWorker.invoke('Widget.render2', 1)
  return { ...state, commands }`,
        'Promise<State>',
      ),
      filename,
    },
    {
      code: inAsync(`
  const commands = await RendererWorker.invoke('Widget.render2', 1)
  const newState: State = { ...state, commands: commands }
  return newState`),
      filename,
    },
    // Assigned to a typed variable
    {
      code: inAsync(`
  const value = await RendererWorker.invoke('a')
  const count: number = value
  return count`),
      filename,
    },
    // Forwarded to another RPC call, as in the `diff2` / `render2` pattern.
    {
      code: inAsync(
        `
  const diff = await RendererWorker.invoke('ColorPicker.diff2', 1)
  const commands = await RendererWorker.invoke('ColorPicker.render2', 1, diff)
  return { ...state, commands }`,
        'Promise<State>',
      ),
      filename,
    },
    {
      code: inAsync(`
  const diff = await rpc.invoke('ColorPicker.diff2', 1)
  await rpc.invokeAndTransfer('ColorPicker.render2', 1, diff)
  await ApplicationRpc.invoke(undefined, 'ColorPicker.render2', 1, diff)
  await invoke('ColorPicker.render2', 1, diff)`),
      filename,
    },
    // Checked with `typeof` before use
    {
      code: inAsync(
        `
  const icon = await ApplicationRpc.invoke(undefined, 'IconTheme.getFileIcon', {})
  return typeof icon === 'string' ? icon : ''`,
        'Promise<string>',
      ),
      filename,
    },
    {
      code: inAsync(`
  const icon = await RendererWorker.invoke('IconTheme.getFileIcon', {})
  if (typeof icon === 'string') {
    return icon.length
  }
  return 0`),
      filename,
    },
    // Unused variables are reported by other rules.
    {
      code: inAsync(`
  const unused = await RendererWorker.invoke('a')`),
      filename,
    },
    // Synchronous `invoke` that is not awaited
    {
      code: inAsync(`
  const value = SyncWorker.invoke('a')
  return value.x`),
      filename,
    },
    // Unresolved types are a compile error, not an untyped result.
    {
      code: `
export const run = async (): Promise<unknown> => {
  const content = await MissingWorker.invoke('FileSystem.readFile')
  return content.length
}
`,
      filename,
    },
    // Without type information the rule does nothing.
    {
      code: `
export const run = async () => {
  const content = await RendererWorker.invoke('FileSystem.readFile')
  return content.length
}
`,
      languageOptions: { parser: undefined, parserOptions: { project: null } },
    },
    {
      code: `${prelude}
export const run = async (): Promise<unknown> => {
  const content = await RendererWorker.invoke('FileSystem.readFile')
  return content.length
}
`,
      filename,
      languageOptions: { parserOptions: { project: null } },
    },
  ],
})
