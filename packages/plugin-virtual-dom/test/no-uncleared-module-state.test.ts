import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-uncleared-module-state.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 'latest',
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

ruleTester.run('no-uncleared-module-state', rule, {
  invalid: [
    {
      code: `
const states = new Map<number, State>()

export const set = (uid: number, state: State): void => {
  states.set(uid, state)
}
`,
      errors: [{ data: { name: 'states' }, messageId: 'noUnclearedModuleState' }],
    },
    {
      code: `
const pending = new Set<number>()

export const markPending = (editorUid: number): void => {
  pending.add(editorUid)
}
`,
      errors: [{ data: { name: 'pending' }, messageId: 'noUnclearedModuleState' }],
    },
    {
      code: `
const cache: Record<number, readonly VirtualDomNode[]> = Object.create(null)

export const set = (uid: number, dom: readonly VirtualDomNode[]): void => {
  cache[uid] = dom
}
`,
      errors: [{ data: { name: 'cache' }, messageId: 'noUnclearedModuleState' }],
    },
    {
      code: `
const versions: Record<number, number> = {}

export const bump = (uid: number): void => {
  versions[uid] = (versions[uid] || 0) + 1
}
`,
      errors: [{ data: { name: 'versions' }, messageId: 'noUnclearedModuleState' }],
    },
    {
      code: `
const latestRequests = new Map()

export const start = (state: State): number => {
  const requestId = latestRequests.get(state.uid) + 1
  latestRequests.set(state.uid, requestId)
  return requestId
}
`,
      errors: [{ data: { name: 'latestRequests' }, messageId: 'noUnclearedModuleState' }],
    },
    {
      code: `
let states = new Map<number, State>()

export const set = (uid: number, state: State): void => {
  states.set(uid, state)
}

export const get = (uid: number): State | undefined => {
  return states.get(uid)
}
`,
      errors: [{ data: { name: 'states' }, messageId: 'noUnclearedModuleState' }],
    },
  ],
  valid: [
    {
      code: `
const states = new Map<number, State>()

export const set = (uid: number, state: State): void => {
  states.set(uid, state)
}

export const dispose = (uid: number): void => {
  states.delete(uid)
}
`,
    },
    {
      code: `
const states = new Map<number, State>()

export const set = (uid: number, state: State): void => {
  states.set(uid, state)
}

export const reset = (): void => {
  states.clear()
}
`,
    },
    {
      code: `
const cache = Object.create(null)

export const set = (uid: number, value: unknown): void => {
  cache[uid] = value
}

export const dispose = (uid: number): void => {
  delete cache[uid]
}
`,
    },
    {
      code: `
const fileContents = new Map<string, string>()

export const set = (uri: string, content: string): void => {
  fileContents.set(uri, content)
}
`,
    },
    {
      code: `
export const states = new Map<number, State>()

export const set = (uid: number, state: State): void => {
  states.set(uid, state)
}
`,
    },
    {
      code: `
const states = new Map<number, State>()

export const set = (uid: number, state: State): void => {
  states.set(uid, state)
}

export { states }
`,
    },
    {
      code: `
export const getStates = (items: readonly Item[]): Map<number, Item> => {
  const states = new Map<number, Item>()
  for (const item of items) {
    states.set(item.uid, item)
  }
  return states
}
`,
    },
    {
      code: `
let states = new Map<number, State>()

export const set = (uid: number, state: State): void => {
  states.set(uid, state)
}

export const reset = (): void => {
  states = new Map()
}
`,
    },
    {
      code: `
const states = new Map<number, State>()

export const set = (uid: number, state: State): void => {
  states.set(uid, state)
}

Registry.register(states)
`,
    },
    {
      code: `
const ids = new Set<number>()

export const add = (id: number): void => {
  ids.add(id)
}
`,
    },
  ],
})
