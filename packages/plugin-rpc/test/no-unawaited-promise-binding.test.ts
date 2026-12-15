import { RuleTester } from 'eslint'
import { fileURLToPath } from 'node:url'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-unawaited-promise-binding.ts'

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
declare const load: () => Promise<number>
declare const loadSync: () => number
declare const loadAny: () => any
declare const loadUnknown: () => unknown
declare const maybeLoad: () => Promise<number> | undefined
declare const thenable: () => { then(resolve: (value: number) => void): void }
declare const consume: (value: unknown) => void
declare const widget: any
declare const getWidgetInvoke: (id: number) => any
declare const rpc: any
`

const inAsync = (body: string): string => `${prelude}
export const run = async (): Promise<unknown> => {
  ${body}
}
`

const inSync = (body: string): string => `${prelude}
export const run = (): unknown => {
  ${body}
}
`

const error = (name: string, output?: string): object => ({
  data: { name },
  messageId: 'unawaitedPromiseBinding',
  suggestions: output === undefined ? [] : [{ messageId: 'addAwait', output }],
})

ruleTester.run('no-unawaited-promise-binding', rule, {
  invalid: [
    // editor-worker #765
    {
      code: inAsync(`
  const commands = invoke('Widget.render2', 1, [])
  const newWidget = { ...widget, newState: { ...widget.newState, commands } }
  return newWidget`),
      errors: [
        error(
          'commands',
          inAsync(`
  const commands = await invoke('Widget.render2', 1, [])
  const newWidget = { ...widget, newState: { ...widget.newState, commands } }
  return newWidget`),
        ),
      ],
      filename,
    },
    {
      // editor-worker #765 as it was: `getWidgetInvoke` returns `any`.
      code: inAsync(`
  const invoke = getWidgetInvoke(1)
  const commands = invoke('Widget.render2', 1, [])
  return { ...widget, newState: { ...widget.newState, commands } }`),
      errors: [
        error(
          'commands',
          inAsync(`
  const invoke = getWidgetInvoke(1)
  const commands = await invoke('Widget.render2', 1, [])
  return { ...widget, newState: { ...widget.newState, commands } }`),
        ),
      ],
      filename,
    },
    {
      code: inAsync(`const result = rpc.invokeAndTransfer('Worker.method', [])
  return [result]`),
      errors: [
        error(
          'result',
          inAsync(`const result = await rpc.invokeAndTransfer('Worker.method', [])
  return [result]`),
        ),
      ],
      filename,
    },
    {
      code: inAsync(`const value = load()
  return { value: value }`),
      errors: [
        error(
          'value',
          inAsync(`const value = await load()
  return { value: value }`),
        ),
      ],
      filename,
    },
    {
      code: inAsync(`const value = load()
  const array = [value]
  consume(array)`),
      errors: [
        error(
          'value',
          inAsync(`const value = await load()
  const array = [value]
  consume(array)`),
        ),
      ],
      filename,
    },
    {
      code: inAsync(`const value = load()
  widget.value = value`),
      errors: [
        error(
          'value',
          inAsync(`const value = await load()
  widget.value = value`),
        ),
      ],
      filename,
    },
    {
      code: inAsync(`const value = load()
  return { ...value }`),
      errors: [
        error(
          'value',
          inAsync(`const value = await load()
  return { ...value }`),
        ),
      ],
      filename,
    },
    {
      code: inAsync(`const value = maybeLoad()
  return { value }`),
      errors: [
        error(
          'value',
          inAsync(`const value = await maybeLoad()
  return { value }`),
        ),
      ],
      filename,
    },
    {
      code: inAsync(`const value = thenable()
  return { value }`),
      errors: [
        error(
          'value',
          inAsync(`const value = await thenable()
  return { value }`),
        ),
      ],
      filename,
    },
    {
      code: inAsync(`const value = load() as Promise<number>
  return { value }`),
      errors: [
        error(
          'value',
          inAsync(`const value = await (load() as Promise<number>)
  return { value }`),
        ),
      ],
      filename,
    },
    {
      // A condition does not consume the promise.
      code: inAsync(`const value = load()
  if (value) {
    consume(1)
  }
  return { value }`),
      errors: [
        error(
          'value',
          inAsync(`const value = await load()
  if (value) {
    consume(1)
  }
  return { value }`),
        ),
      ],
      filename,
    },
    {
      // Storing into an untyped (any) property is not intentional.
      code: inAsync(`const value = load()
  const state: { value: any } = { value }
  return state`),
      errors: [
        error(
          'value',
          inAsync(`const value = await load()
  const state: { value: any } = { value }
  return state`),
        ),
      ],
      filename,
    },
    {
      // No suggestion outside async functions.
      code: inSync(`const value = load()
  return { value }`),
      errors: [error('value')],
      filename,
    },
  ],
  valid: [
    ...[
      `const value = await load()
  return { value }`,
      `const value = load()
  return { value: await value }`,
      `const value = load()
  value.then(consume)
  return { value }`,
      `const value = load()
  value.catch(consume)
  return { value }`,
      `const value = load()
  value.finally(() => {})
  return { value }`,
      `const value = load()
  widget.value = value
  return value`,
      `const value = load()
  const fn = () => value
  return { value, fn }`,
      `const value = load()
  consume(value)
  return { value }`,
      `const value = load()
  new Set([value])
  return { value }`,
      `const a = load()
  const b = load()
  await Promise.all([a, b])
  return { a, b }`,
      `const a = load()
  await Promise.all([[a]])
  return { a }`,
      `const value = load()
  const other = value
  return { value, other: await other }`,
      `const value = load()
  let other
  other = value
  return { value, other }`,
      `const value = load()
  void value
  return { value }`,
      // Explicitly typed properties are meant to hold the promise.
      `const promise = load()
  const state: { promise: Promise<number> } = { promise }
  return state`,
      `const promise = load()
  const state: { promise: Promise<number> | undefined } = { promise: undefined }
  state.promise = promise
  return state`,
      `const promise = load()
  const promises: Promise<number>[] = [promise]
  return promises.length`,
      `const store = <T>(value: { value: T }): T => value.value
  const value = load()
  store({ value })
  return 1`,
      // Not a promise.
      `const value = loadSync()
  return { value }`,
      `const value = loadAny()
  return { value }`,
      `const value = loadUnknown()
  return { value }`,
      `const value = rpc.send('Worker.method')
  return { value }`,
      `const invoke = getWidgetInvoke(1)
  const value = await invoke('Widget.render2')
  return { value }`,
      `const value = load()
  return value.constructor`,
    ].map((body) => ({ code: inAsync(body), filename })),
    {
      code: `${prelude}
export function* run() {
  const value = load()
  yield value
  return { value }
}`,
      filename,
    },
    {
      // Without type information, the rule does nothing.
      code: `const value = load()
export const state = { value }`,
      languageOptions: {
        parser: undefined,
        parserOptions: { project: null },
      },
    },
  ],
})
