import { RuleTester } from 'eslint'
import { fileURLToPath } from 'node:url'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-discarded-state-result.ts'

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
interface ExplorerState {
  readonly focused: boolean
  readonly items: readonly string[]
  readonly uid: number
}

type SearchState = {
  readonly value: string
}

interface Options {
  readonly force: boolean
}

interface Tab {
  readonly title: string
}

declare const invoke: (method: string, ...params: readonly unknown[]) => Promise<any>
declare const consume: (value: unknown) => void
declare const ExplorerStates: { get(uid: number): { newState: ExplorerState; oldState: ExplorerState }; set(uid: number, oldState: ExplorerState, newState: ExplorerState): void }

const refresh = async (state: ExplorerState): Promise<ExplorerState> => {
  const items = await invoke('FileSystem.readDirWithFileTypes')
  return { ...state, items }
}

const focus = (state: ExplorerState): ExplorerState => {
  if (state.focused) {
    return state
  }
  return { ...state, focused: true }
}

function blur(state: ExplorerState): ExplorerState {
  return { ...state, focused: false }
}

const setItems = (state: ExplorerState, items: readonly string[]): ExplorerState => ({ ...state, items })

const selectIndex = (index: number, state: ExplorerState): ExplorerState => {
  return { ...state, items: state.items.slice(index) }
}

const setValue = (state: SearchState, value: string): SearchState => {
  return { ...state, value }
}

const Refresh = { refresh }

const Commands = { Refresh }

class Updater {
  update(state: ExplorerState): ExplorerState {
    return { ...state, focused: true }
  }
}

const updater = new Updater()

// Only called for its side effect: always returns the state it was given.
const focusElement = async (state: ExplorerState): Promise<ExplorerState> => {
  if (!state.focused) {
    return state
  }
  await invoke('Focus.setFocus', state.uid)
  return state
}

const focusElementLater = async (state: ExplorerState): Promise<ExplorerState> => {
  return focusElement(state)
}

const focusElementMuchLater = async (state: ExplorerState, delay: number): Promise<ExplorerState> => {
  if (delay === 0) {
    return state
  }
  return await focusElementLater(state)
}

const logState = (state: ExplorerState): ExplorerState => (state as ExplorerState)!

// Saves the new state itself.
const loadAndStore = async (state: ExplorerState): Promise<ExplorerState> => {
  const newState = await refresh(state)
  ExplorerStates.set(state.uid, state, newState)
  return newState
}

const refreshOther = async (state: ExplorerState): Promise<ExplorerState> => {
  return refresh(ExplorerStates.get(state.uid).newState)
}

const recurse = (state: ExplorerState): ExplorerState => {
  return recurse(state)
}
`

const inAsync = (body: string, extra = ''): string => `${prelude}${extra}
export const run = async (state: ExplorerState, searchState: SearchState): Promise<unknown> => {
  ${body}
}
`

const error = (name: string, argument = 'state', type = 'ExplorerState'): object => ({
  data: { argument, name, type },
  messageId: 'noDiscardedStateResult',
})

ruleTester.run('no-discarded-state-result', rule, {
  invalid: [
    {
      code: inAsync(`await refresh(state)
  return state`),
      errors: [error('refresh')],
      filename,
    },
    {
      // The promise is not even awaited.
      code: inAsync(`refresh(state)
  return state`),
      errors: [error('refresh')],
      filename,
    },
    {
      code: inAsync(`void refresh(state)`),
      errors: [error('refresh')],
      filename,
    },
    {
      code: inAsync(`Refresh.refresh(state)`),
      errors: [error('Refresh.refresh')],
      filename,
    },
    {
      code: inAsync(`await Commands.Refresh.refresh(state)`),
      errors: [error('Commands.Refresh.refresh')],
      filename,
    },
    {
      code: inAsync(`await Commands['Refresh'].refresh(state)`),
      errors: [error('refresh')],
      filename,
    },
    {
      code: inAsync(`focus(state)
  return state`),
      errors: [error('focus')],
      filename,
    },
    {
      code: inAsync(`blur(state)`),
      errors: [error('blur')],
      filename,
    },
    {
      code: inAsync(`setItems(state, [])`),
      errors: [error('setItems')],
      filename,
    },
    {
      // The state is not the first argument.
      code: inAsync(`selectIndex(1, state)`),
      errors: [error('selectIndex')],
      filename,
    },
    {
      // Type alias instead of interface.
      code: inAsync(`setValue(searchState, 'abc')`),
      errors: [error('setValue', 'searchState', 'SearchState')],
      filename,
    },
    {
      code: inAsync(`const newState = focus(state)
  blur(newState)
  return newState`),
      errors: [error('blur', 'newState')],
      filename,
    },
    {
      code: inAsync(`const { newState } = ExplorerStates.get(1)
  await refresh(newState)`),
      errors: [error('refresh', 'newState')],
      filename,
    },
    {
      code: inAsync(`updater.update(state)`),
      errors: [error('updater.update')],
      filename,
    },
    {
      code: inAsync(`await refresh(state)!`),
      errors: [error('refresh')],
      filename,
    },
    {
      code: inAsync(`(await refresh(state)) as ExplorerState`),
      errors: [error('refresh')],
      filename,
    },
    {
      code: inAsync(`Refresh?.refresh(state)`),
      errors: [error('Refresh.refresh')],
      filename,
    },
    {
      code: inAsync(`if (state.focused) {
    await refresh(state)
  }
  for (const item of state.items) {
    focus(state)
  }`),
      errors: [error('refresh'), error('focus')],
      filename,
    },
    {
      // The inner function does not return the state it was given.
      code: inAsync(`await refreshOther(state)`),
      errors: [error('refreshOther')],
      filename,
    },
    {
      code: inAsync(`recurse(state)`),
      errors: [error('recurse')],
      filename,
    },
    {
      code: inAsync(
        `update(state)`,
        `
const update = function (state: ExplorerState): ExplorerState {
  return { ...state, focused: true }
}`,
      ),
      errors: [error('update')],
      filename,
    },
    {
      // A destructured parameter cannot be returned unchanged.
      code: inAsync(
        `destructured(state)`,
        `
const destructured = ({ focused, ...rest }: ExplorerState): ExplorerState => {
  return { ...rest, focused: !focused }
}`,
      ),
      errors: [error('destructured')],
      filename,
    },
  ],
  valid: [
    ...[
      // The result is used.
      `return refresh(state)`,
      `return await refresh(state)`,
      `const newState = await refresh(state)
  return newState`,
      `let newState = state
  newState = await refresh(state)
  return newState`,
      `consume(await refresh(state))`,
      `return blur(focus(state))`,
      `return [focus(state)]`,
      `return { state: focus(state) }`,
      `const promise = refresh(state)
  return promise`,
      `await Promise.all([refresh(state)])`,
      `return state.focused ? focus(state) : blur(state)`,
      `const { items } = await refresh(state)
  return items`,
      `return (await refresh(state)).items`,
      `refresh(state).then(consume)`,
      `await refresh(state).then((newState) => ExplorerStates.set(1, state, newState))`,
      `const update = (): ExplorerState => focus(state)
  return update()`,
      // The state is not passed as an identifier.
      `await refresh({ ...state, focused: true })`,
      `await refresh(ExplorerStates.get(1).newState)`,
      // Functions that always return the state they were given are called for their side effects.
      `await focusElement(state)
  return state`,
      `await focusElementLater(state)`,
      `await focusElementMuchLater(state, 1)`,
      `logState(state)`,
      // Functions that save the new state themselves.
      `await loadAndStore(state)
  return ExplorerStates.get(state.uid).newState`,
      // Not a call.
      `state.items`,
      `await invoke('Explorer.refresh', state)`,
      `consume(state)`,
    ].map((body) => ({ code: inAsync(body), filename })),
    {
      // void and Promise<void>
      code: inAsync(
        `save(state)
  await saveAsync(state)`,
        `
const save = (state: ExplorerState): void => {
  consume(state)
}
const saveAsync = async (state: ExplorerState): Promise<void> => {
  await invoke('State.save', state)
}`,
      ),
      filename,
    },
    {
      // Returns something else than the state.
      code: inAsync(
        `getItems(state)
  await isFocused(state)
  toOptions(state)
  getOther(state)
  maybeRefresh(state)
  getStates(state)`,
        `
const getItems = (state: ExplorerState): readonly string[] => state.items
const isFocused = async (state: ExplorerState): Promise<boolean> => state.focused
const toOptions = (state: ExplorerState): Options => ({ force: state.focused })
const getOther = (state: ExplorerState): SearchState => ({ value: state.items.join('') })
const maybeRefresh = (state: ExplorerState): ExplorerState | undefined => (state.focused ? { ...state } : undefined)
const getStates = (state: ExplorerState): readonly ExplorerState[] => [{ ...state }]`,
      ),
      filename,
    },
    {
      // Types that are not view states: mutating helpers are common for these.
      code: inAsync(
        `append(element)
  sortItems(items)
  trim(text)
  withForce(options)
  rename(tab)
  register(map)
  increment(count)`,
        `
declare const element: HTMLElement
declare const items: string[]
declare const text: string
declare const options: Options
declare const tab: Tab
declare const map: Map<string, number>
declare const count: number
const append = (node: HTMLElement): HTMLElement => {
  node.append('a')
  return { ...node }
}
const sortItems = (values: string[]): string[] => [...values].sort()
const trim = (value: string): string => value.trim()
const withForce = (value: Options): Options => ({ ...value, force: true })
const rename = (value: Tab): Tab => ({ ...value, title: 'new' })
const register = (value: Map<string, number>): Map<string, number> => new Map(value)
const increment = (value: number): number => value + 1`,
      ),
      filename,
    },
    {
      // Builder-style and fluent APIs that return the object they are called on.
      code: inAsync(
        `map.set('a', 1)
  array.push('a')
  builder.merge(other)
  builderState.merge(otherState)
  set.add(state)`,
        `
declare const map: Map<string, ExplorerState>
declare const array: string[]
declare const set: Set<ExplorerState>
class Builder {
  merge(other: Builder): Builder {
    return this
  }
}
declare const builder: Builder
declare const other: Builder
interface BuilderState {
  merge(other: BuilderState): BuilderState
}
const builderState: BuilderState = {
  merge(other: BuilderState): BuilderState {
    return { ...other }
  },
}
declare const otherState: BuilderState`,
      ),
      filename,
    },
    {
      // Classes whose name ends in State are stateful objects, not immutable view state.
      code: inAsync(
        `connect(connection)`,
        `
class ConnectionState {
  open = false
}
declare const connection: ConnectionState
const connect = (value: ConnectionState): ConnectionState => {
  const next = new ConnectionState()
  next.open = !value.open
  return next
}`,
      ),
      filename,
    },
    {
      // any, unknown and generic functions.
      code: inAsync(
        `anyFunction(state)
  await anyState(anyValue)
  unknownState(state)
  identity(state)
  freeze(state)
  Object.freeze(state)
  Object.assign(state, state)`,
        `
declare const anyFunction: any
declare const anyValue: any
const anyState = async (value: any): Promise<any> => ({ ...value })
const unknownState = (value: unknown): unknown => value
const identity = <T>(value: T): T => ({ ...value })
const freeze = <T extends ExplorerState>(value: T): T => ({ ...value })`,
      ),
      filename,
    },
    {
      // Without the function body it is unknown whether the function has side effects.
      code: inAsync(
        `declared(state)
  await callback(state)
  overloaded(state)
  api.update(state)`,
        `
declare const declared: (state: ExplorerState) => ExplorerState
declare const callback: (state: ExplorerState) => Promise<ExplorerState>
function overloaded(state: ExplorerState): ExplorerState
function overloaded(state: ExplorerState, force: boolean): ExplorerState
function overloaded(state: ExplorerState, force?: boolean): ExplorerState {
  return { ...state, focused: Boolean(force) }
}
declare const api: { update(state: ExplorerState): ExplorerState }`,
      ),
      filename,
    },
    {
      // The returned state type differs from the type of the argument.
      code: inAsync(
        `toSearchState(state)
  widen(narrow)
  refresh(...states)`,
        `
interface NarrowState extends ExplorerState {
  readonly extra: number
}
declare const narrow: NarrowState
declare const states: [ExplorerState]
const toSearchState = (value: ExplorerState): SearchState => ({ value: String(value.uid) })
const widen = (value: ExplorerState): ExplorerState => ({ ...value })`,
      ),
      filename,
    },
    {
      // Arrow functions with an expression body return the value.
      code: `${prelude}
export const run = (state: ExplorerState): ExplorerState => focus(state)
export const runAsync = (state: ExplorerState): Promise<ExplorerState> => refresh(state)
export const wrapped = (state: ExplorerState): (() => ExplorerState) => () => blur(state)
`,
      filename,
    },
    {
      // Without type information, the rule does nothing.
      code: `const refresh = (state) => ({ ...state })
export const run = (state) => {
  refresh(state)
  return state
}`,
      languageOptions: {
        parser: undefined,
        parserOptions: { project: null },
      },
    },
  ],
})
