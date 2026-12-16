import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-state-mutation.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('no-state-mutation', rule, {
  invalid: [
    {
      code: `export const handleClick = (state) => { state.focused = true; return state }`,
      errors: [
        {
          column: 41,
          data: { text: 'state.focused' },
          endColumn: 61,
          line: 1,
          messageId: 'noStateMutation',
        },
      ],
    },
    {
      code: `export const f = (state) => { state.a.b = 1 }`,
      errors: [{ data: { text: 'state.a.b' }, messageId: 'noStateMutation' }],
    },
    {
      code: `export const f = (state, key) => { state[key] = 1 }`,
      errors: [{ data: { text: 'state[key]' }, messageId: 'noStateMutation' }],
    },
    {
      code: `export const f = (state) => { state.count += 1 }`,
      errors: [{ messageId: 'noStateMutation' }],
    },
    {
      code: `export const f = (state) => { state.value ??= 0 }`,
      errors: [{ messageId: 'noStateMutation' }],
    },
    {
      code: `export const f = (oldState, newState) => { newState.commands = [] }`,
      errors: [{ data: { text: 'newState.commands' }, messageId: 'noStateMutation' }],
    },
    {
      code: `export const f = (oldState) => { oldState.x = 1 }`,
      errors: [{ messageId: 'noStateMutation' }],
    },
    {
      code: `export const f = (prevState) => { prevState.x = 1 }`,
      errors: [{ messageId: 'noStateMutation' }],
    },
    {
      code: `export const f = (state) => { state.count++ }`,
      errors: [{ data: { text: 'state.count' }, messageId: 'noStateMutation' }],
    },
    {
      code: `export const f = (state) => { --state.count }`,
      errors: [{ messageId: 'noStateMutation' }],
    },
    {
      code: `export const f = (state) => { delete state.cache }`,
      errors: [{ data: { text: 'state.cache' }, messageId: 'noStateMutation' }],
    },
    ...['push(x)', 'pop()', 'shift()', 'unshift(x)', 'splice(0, 1)', 'sort()', 'reverse()', 'fill(0)', 'copyWithin(0, 1)'].map((call) => ({
      code: `export const f = (state, x) => { state.items.${call} }`,
      errors: [{ data: { text: 'state.items' }, messageId: 'noStateMutation' }],
    })),
    {
      code: `export const f = (state, x) => { state.a.items.push(x) }`,
      errors: [{ data: { text: 'state.a.items' }, messageId: 'noStateMutation' }],
    },
    {
      code: `export const f = (state, x) => { state.items!.push(x) }`,
      errors: [{ messageId: 'noStateMutation' }],
    },
    {
      code: `export const f = (state, x) => { Object.assign(state, x) }`,
      errors: [{ data: { text: 'state' }, messageId: 'noStateMutation' }],
    },
    {
      code: `export const f = (state, x) => { Object.assign(state.options, x) }`,
      errors: [{ data: { text: 'state.options' }, messageId: 'noStateMutation' }],
    },
    {
      code: `
import type { ExplorerState } from './ExplorerState.ts'
export const f = (s: ExplorerState) => { s.focused = true }
`,
      errors: [{ data: { text: 's.focused' }, messageId: 'noStateMutation' }],
    },
    {
      code: `export const f = (s: Readonly<ExplorerState>) => { s.items.push(1) }`,
      errors: [{ messageId: 'noStateMutation' }],
    },
    {
      code: `export const f = (s: Types.ExplorerState) => { s.x = 1 }`,
      errors: [{ messageId: 'noStateMutation' }],
    },
    {
      code: `export function f(state: ExplorerState = defaultState) { state.x = 1 }`,
      errors: [{ messageId: 'noStateMutation' }],
    },
    {
      code: `
export const f = (state) => {
  const update = () => {
    state.x = 1
  }
  update()
}
`,
      errors: [{ messageId: 'noStateMutation' }],
    },
    {
      code: `
const state = { x: 0 }
export const f = (state) => { state.x = 1 }
`,
      errors: [{ messageId: 'noStateMutation' }],
    },
  ],
  valid: [
    `export const f = (state) => state.items.length`,
    `export const f = (state) => ({ ...state, focused: true })`,
    `export const f = (state) => state.items.toSorted()`,
    `export const f = (state) => state.items.slice().sort()`,
    `export const f = (state, x) => { const items = [...state.items]; items.push(x); return { ...state, items } }`,
    `export const f = (state) => { const { items } = state; return items.map((item) => item) }`,
    `export const f = (state) => Object.assign({}, state, { x: 1 })`,
    `
export const state = { editor: undefined, timeout: -1 }
export const setEditor = (editor) => { state.editor = editor; state.timeout++ }
`,
    `
const state = { warned: [] }
const warn = (fn) => { state.warned.push(fn) }
`,
    `export const f = (state) => { state = { ...state, x: 1 }; return state }`,
    `export const f = (s: Options) => { s.x = 1 }`,
    `export const f = (s: ReadonlyArray<ExplorerState>) => { s.length = 0 }`,
    `
export const outer = (state) => {
  return (state) => {}
}
export const g = (item) => {
  const inner = (state) => state
  item.x = 1
}
`,
    `
export const f = (state) => {
  const g = (other) => { other.x = 1 }
  return g
}
`,
    `
export const f = (state) => {
  return (s) => {
    let state = { x: 0 }
    state.x = 1
  }
}
`,
    `
interface ScannerState {
  quote: string
}
const scanLine = (line: string, state: ScannerState): void => {
  state.quote = line
}
`,
    `
export type ParserState = { index: number }
export const next = (state: ParserState) => { state.index++ }
`,
  ],
})
