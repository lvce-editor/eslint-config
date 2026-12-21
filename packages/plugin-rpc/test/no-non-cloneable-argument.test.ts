import { RuleTester } from 'eslint'
import { fileURLToPath } from 'node:url'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-non-cloneable-argument.ts'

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
interface Rpc {
  readonly invoke: (method: string, ...params: readonly unknown[]) => Promise<any>
  readonly invokeAndTransfer: (method: string, ...params: readonly unknown[]) => Promise<any>
}
declare const RendererWorker: Rpc
declare const rpc: Rpc
declare const anyRpc: any
declare const ApplicationRpc: {
  readonly invoke: (applicationId: string | undefined, method: string, ...params: readonly unknown[]) => Promise<any>
}
declare const invoke: Rpc['invoke']
declare const invokeAndTransfer: Rpc['invokeAndTransfer']
declare const applicationId: string | undefined
declare const uid: number
declare const load: () => Promise<number>
declare const maybeLoad: () => Promise<number> | undefined
declare const thenable: { then(resolve: (value: number) => void): void }
declare const callback: () => void
declare const maybeCallback: (() => void) | undefined
declare const callbackOrText: (() => void) | string
declare const callbackOrPromise: (() => void) | Promise<void>
declare const anyValue: any
declare const unknownValue: unknown
declare const objectValue: object
declare const sym: symbol
declare const uniqueSym: unique symbol
declare const maybeSym: symbol | undefined
class Service {
  readonly name = 'service'
  run(): void {}
}
interface Position {
  readonly columnIndex: number
  readonly rowIndex: number
}
type Options = {
  readonly label: string
  readonly onDone: () => void
}
interface LocatorLike {
  readonly click: () => Promise<void>
  readonly selector: string
}
class Locator implements LocatorLike {
  readonly selector = 'button'
  async click(): Promise<void> {}
}
interface WithLocator {
  readonly locator: LocatorLike
}
type WithLocatorAlias = {
  readonly locator: LocatorLike
}
interface OptionalOptions {
  readonly label: string
  readonly onDone?: () => void
}
type Nested = {
  readonly options: Options
}
interface DeepOne {
  readonly two: { readonly three: { readonly four: { readonly onDone: () => void } } }
}
interface Tree {
  readonly children: readonly Tree[]
  readonly name: string
  readonly parent: Tree | undefined
}
type TreeWithCallback = {
  readonly children: readonly TreeWithCallback[]
  readonly visit: () => void
}
type WithMethod = {
  dispose(): void
  readonly id: number
}
type WithPromise = {
  readonly ready: Promise<void>
}
type WithAccessor = {
  get value(): () => void
}
interface WithService {
  readonly service: Service
  readonly error: Error
  readonly map: Map<string, () => void>
  readonly date: Date
  readonly buffer: Uint8Array
}
interface Indexed {
  readonly [key: string]: () => void
}
type Branded = string & { readonly brand: unique symbol }
declare const position: Position
declare const options: Options
declare const optionalOptions: OptionalOptions
declare const nested: Nested
declare const deepOne: DeepOne
declare const tree: Tree
declare const treeWithCallback: TreeWithCallback
declare const withMethod: WithMethod
declare const withPromise: WithPromise
declare const withService: WithService
declare const withAccessor: WithAccessor
declare const readonlyOptions: Readonly<Options>
declare const pickedOptions: Pick<Options, 'onDone'>
declare const intersected: Options & { readonly id: number }
declare const locatorLike: LocatorLike
declare const locator: Locator
declare const withLocator: WithLocator
declare const withLocatorAlias: WithLocatorAlias
declare const indexed: Indexed
declare const branded: Branded
declare const service: Service
declare const callbacks: readonly (() => void)[]
declare const mixedList: readonly (string | (() => void))[]
declare const pair: readonly [number, () => void]
declare const numbers: readonly number[]
declare const error: Error
declare const map: Map<string, number>
declare const set: Set<number>
declare const date: Date
declare const regex: RegExp
declare const bytes: Uint8Array
declare const buffer: ArrayBuffer
declare const method: string
declare const methodOrCallback: string | (() => void)
declare const rest: readonly (() => void)[]
enum Direction {
  Up,
  Down,
}
`

const wrap = (body: string): string => `${prelude}
export const run = async <T, F extends () => void>(generic: T, genericFunction: F): Promise<unknown> => {
  ${body}
  return undefined
}
`

const error = (messageId: string, subject: string): object => ({
  data: { subject },
  messageId,
})

ruleTester.run('no-non-cloneable-argument', rule, {
  invalid: [
    // functions
    {
      code: wrap(`await RendererWorker.invoke('Viewlet.send', uid, callback)`),
      errors: [error('function', '`callback`')],
      filename,
    },
    {
      code: wrap(`await RendererWorker.invoke('Viewlet.send', () => {})`),
      errors: [error('function', 'This value')],
      filename,
    },
    {
      code: wrap(`await RendererWorker.invoke('Viewlet.send', function () {})`),
      errors: [error('function', 'This value')],
      filename,
    },
    {
      code: wrap(`await RendererWorker.invoke('Viewlet.send', async (value: number): Promise<number> => {
    return value + 1
  })`),
      errors: [error('function', 'This value')],
      filename,
    },
    {
      code: wrap(`await RendererWorker.invokeAndTransfer('Viewlet.send', callback)`),
      errors: [error('function', '`callback`')],
      filename,
    },
    {
      code: wrap(`await invoke('Viewlet.send', callback)`),
      errors: [error('function', '`callback`')],
      filename,
    },
    {
      code: wrap(`await invokeAndTransfer('Viewlet.send', callback)`),
      errors: [error('function', '`callback`')],
      filename,
    },
    {
      code: wrap(`await rpc['invoke']('Viewlet.send', callback)`),
      errors: [error('function', '`callback`')],
      filename,
    },
    // an untyped RPC does not matter: only the argument types are used
    {
      code: wrap(`await anyRpc.invoke('Viewlet.send', callback)`),
      errors: [error('function', '`callback`')],
      filename,
    },
    {
      code: wrap(`await ApplicationRpc.invoke(applicationId, 'Viewlet.send', callback)`),
      errors: [error('function', '`callback`')],
      filename,
    },
    {
      code: wrap(`await ApplicationRpc.invoke('app-1', 'Viewlet.send', uid, callback)`),
      errors: [error('function', '`callback`')],
      filename,
    },
    // method name is a variable or a template literal
    {
      code: wrap(`await rpc.invoke(method, callback)`),
      errors: [error('function', '`callback`')],
      filename,
    },
    {
      code: wrap('await rpc.invoke(`${method}.send`, callback)'),
      errors: [error('function', '`callback`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', callback, callback)`),
      errors: [error('function', '`callback`'), error('function', '`callback`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', Service)`),
      errors: [error('function', '`Service`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', service.run)`),
      errors: [error('function', '`service.run`')],
      filename,
    },
    // every member of the union is not cloneable
    {
      code: wrap(`await rpc.invoke('Viewlet.send', callbackOrPromise)`),
      errors: [error('function', '`callbackOrPromise`')],
      filename,
    },
    // nested in object and array literals: the report points at the value
    {
      code: wrap(`await rpc.invoke('Viewlet.send', { onDone: () => {} })`),
      errors: [{ ...error('function', 'This value'), column: 46 }],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', { onDone() {} })`),
      errors: [error('function', 'This value')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', { callback })`),
      errors: [error('function', '`callback`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', { a: { b: { callback } } })`),
      errors: [error('function', '`callback`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', [uid, callback])`),
      errors: [error('function', '`callback`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', { items: [{ run: callback }] })`),
      errors: [error('function', '`callback`')],
      filename,
    },
    // nested in the type of a value
    {
      code: wrap(`await rpc.invoke('Viewlet.send', options)`),
      errors: [error('function', '`options.onDone`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', nested)`),
      errors: [error('function', '`nested.options.onDone`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', { ...options, label: 'b' })`),
      errors: [error('function', '`options.onDone`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', { value: nested })`),
      errors: [error('function', '`nested.options.onDone`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', withMethod)`),
      errors: [error('function', '`withMethod.dispose`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', callbacks)`),
      errors: [error('function', '`callbacks[]`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', { callbacks })`),
      errors: [error('function', '`callbacks[]`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', treeWithCallback)`),
      errors: [error('function', '`treeWithCallback.visit`')],
      filename,
    },
    {
      code: wrap(`const local = { label: 'a', onDone: (): void => {} }
  await rpc.invoke('Viewlet.send', local)`),
      errors: [error('function', '`local.onDone`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke(
    'Viewlet.send',
    (await import('node:path')).posix.join('a', 'b', 'c', 'd', 'e') === 'a' ? options : options,
  )`),
      errors: [error('function', '`onDone` of this value')],
      filename,
    },
    // symbols
    {
      code: wrap(`await rpc.invoke('Viewlet.send', sym)`),
      errors: [error('symbol', '`sym`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', uniqueSym)`),
      errors: [error('symbol', '`uniqueSym`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', Symbol('id'))`),
      errors: [error('symbol', "`Symbol('id')`")],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', { id: sym })`),
      errors: [error('symbol', '`sym`')],
      filename,
    },
    // promises
    {
      code: wrap(`await rpc.invoke('Viewlet.send', load())`),
      errors: [error('promise', '`load()`')],
      filename,
    },
    {
      code: wrap(`const pending = load()
  await rpc.invoke('Viewlet.send', pending)`),
      errors: [error('promise', '`pending`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', rpc.invoke('Viewlet.load', uid))`),
      errors: [error('promise', "`rpc.invoke('Viewlet.load', uid)`")],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', thenable)`),
      errors: [error('promise', '`thenable`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', { value: load() })`),
      errors: [error('promise', '`load()`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', withPromise)`),
      errors: [error('promise', '`withPromise.ready`')],
      filename,
    },
    {
      code: wrap(`const pending = load()
  await rpc.invoke('Viewlet.send', [pending])`),
      errors: [error('promise', '`pending`')],
      filename,
    },
    // renderer-worker ViewletExtensionDetail
    {
      code: wrap(`const diffResult = rpc.invoke('ExtensionDetail.diff2', uid)
  const commands = await rpc.invoke('ExtensionDetail.render2', uid, diffResult)
  return commands`),
      errors: [error('promise', '`diffResult`')],
      filename,
    },
    // a Promise variable in an object literal that is also consumed elsewhere is not
    // reported by rpc/no-unawaited-promise-binding
    {
      code: wrap(`const pending = load()
  await rpc.invoke('Viewlet.send', { pending })
  await pending`),
      errors: [error('promise', '`pending`')],
      filename,
    },
    {
      code: wrap(`await rpc.invoke('Viewlet.send', { ready: withPromise.ready })`),
      errors: [error('promise', '`withPromise.ready`')],
      filename,
    },
  ],
  valid: [
    // cloneable values
    { code: wrap(`await rpc.invoke('Viewlet.send', uid, 'text', true, null, undefined, 1n)`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', position, numbers, { uid, items: [1, 2] })`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', Direction.Up, branded)`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', [], {})`), filename },
    // class instances and library types are not checked
    { code: wrap(`await rpc.invoke('Viewlet.send', error, map, set, date, regex, bytes, buffer)`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', new Error('failed'), new Map(), new Uint8Array(1))`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', service, { service })`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', withService)`), filename },
    // a value typed as an interface can be a class instance, whose methods are on the prototype (test-worker)
    { code: wrap(`await rpc.invoke('TestFrameWork.performAction', locatorLike, 'click', {})`), filename },
    { code: wrap(`await rpc.invoke('TestFrameWork.performAction', locator, { locator, locatorLike })`), filename },
    { code: wrap(`await rpc.invoke('TestFrameWork.performAction', withLocator, withLocatorAlias, [locatorLike])`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', withAccessor)`), filename },
    // library utility types and intersections are not looked into
    { code: wrap(`await rpc.invoke('Viewlet.send', readonlyOptions, pickedOptions, intersected)`), filename },
    // any, unknown, object and type parameters
    { code: wrap(`await rpc.invoke('Viewlet.send', anyValue, unknownValue, objectValue, generic, genericFunction)`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', { anyValue, unknownValue, generic })`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', callback as any)`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', anyValue.callback, JSON.parse('{}'))`), filename },
    // unions where only some members are not cloneable
    { code: wrap(`await rpc.invoke('Viewlet.send', maybeCallback, callbackOrText, maybeSym, maybeLoad())`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', { onDone: maybeCallback })`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', optionalOptions)`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', mixedList)`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', uid > 1 ? callback : undefined)`), filename },
    // only the first function in a tuple would be a guess
    { code: wrap(`await rpc.invoke('Viewlet.send', pair)`), filename },
    // index signatures
    { code: wrap(`await rpc.invoke('Viewlet.send', indexed)`), filename },
    // recursive types
    { code: wrap(`await rpc.invoke('Viewlet.send', tree, { tree })`), filename },
    // deeper than the checked depth
    { code: wrap(`await rpc.invoke('Viewlet.send', deepOne)`), filename },
    // the method name and the application id are not arguments
    { code: wrap(`await rpc.invoke(methodOrCallback as string)`), filename },
    { code: wrap(`await ApplicationRpc.invoke(applicationId, 'Viewlet.send', uid)`), filename },
    { code: wrap(`await ApplicationRpc.invoke(applicationId, method, uid)`), filename },
    // not an RPC call shape: no method name
    { code: wrap(`await rpc.invoke(callback)`), filename },
    { code: wrap(`await rpc.invoke(callback, callback)`), filename },
    { code: wrap(`await rpc.invoke(uid, callback)`), filename },
    { code: wrap(`await rpc.invoke()`), filename },
    // other methods
    {
      code: wrap(`declare const emitter: { on(event: string, listener: () => void): void; call(name: string, fn: () => void): void }
  emitter.on('change', callback)
  emitter.call('change', callback)`),
      filename,
    },
    // spread arguments are not checked
    { code: wrap(`await rpc.invoke('Viewlet.send', ...rest)`), filename },
    { code: wrap(`await rpc.invoke(...(['Viewlet.send', 1] as const))`), filename },
    // spreading a function or a Promise copies no function
    { code: wrap(`await rpc.invoke('Viewlet.send', { ...callback, ...load() })`), filename },
    // getters are evaluated when the object is cloned
    {
      code: wrap(`await rpc.invoke('Viewlet.send', {
    get value() {
      return 1
    },
  })`),
      filename,
    },
    // awaited and called values
    { code: wrap(`await rpc.invoke('Viewlet.send', await load(), callback(), await rpc.invoke('Viewlet.load'))`), filename },
    { code: wrap(`await rpc.invoke('Viewlet.send', { value: await load() })`), filename },
    // reported at the declaration by rpc/no-unawaited-promise-binding
    {
      code: wrap(`const commands = rpc.invoke('Viewlet.render', uid)
  await rpc.invoke('Viewlet.send', { commands })`),
      filename,
    },
    {
      code: wrap(`const pending = load()
  const state = { pending }
  await rpc.invoke('Viewlet.send', { uid, pending })
  return state`),
      filename,
    },
    // without type information
    {
      code: `
export const run = async (rpc, callback) => {
  await rpc.invoke('Viewlet.send', callback, () => {}, { onDone: () => {} })
}
`,
      languageOptions: {
        parser: undefined,
        parserOptions: { project: null },
      },
    },
  ],
})
