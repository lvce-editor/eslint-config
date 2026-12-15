import { RuleTester } from 'eslint'
import * as rule from '../src/rules/require-state-isolation.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

const imports = `
import { expect, test } from '@jest/globals'
import * as ExplorerStates from '../src/parts/ExplorerStates/ExplorerStates.ts'
`

ruleTester.run('require-state-isolation', rule, {
  invalid: [
    {
      code: `${imports}
test('a', () => {
  ExplorerStates.set(1, oldState, newState)
})

test('b', () => {
  ExplorerStates.set(1, oldState, newState)
  ExplorerStates.set(2, oldState, newState)
})

test('c', () => {
  ExplorerStates.set(1, oldState, newState)
})
`,
      errors: [
        { data: { name: 'ExplorerStates' }, line: 10, messageId: 'requireStateIsolation' },
        { data: { name: 'ExplorerStates' }, line: 15, messageId: 'requireStateIsolation' },
      ],
    },
    {
      code: `${imports}
ExplorerStates.set(1, oldState, newState)

it('reads', () => {
  ExplorerStates.set(2, oldState, newState)
})
`,
      errors: [{ line: 8, messageId: 'requireStateIsolation' }],
    },
    {
      code: `${imports}
const setup = (state) => {
  ExplorerStates.set(1, state, state)
}

test('a', () => {
  setup(state)
})

test('b', () => {
  setup(state)
})
`,
      errors: [{ line: 14, messageId: 'requireStateIsolation' }],
    },
    {
      code: `${imports}
import * as EditorStates from '../src/parts/EditorStates/EditorStates.ts'

beforeEach(() => {
  EditorStates.clear()
})

test('a', () => {
  ExplorerStates.set(1, oldState, newState)
})

test('b', () => {
  ExplorerStates.set(1, oldState, newState)
})
`,
      errors: [{ data: { name: 'ExplorerStates' }, messageId: 'requireStateIsolation' }],
    },
    {
      code: `${imports}
describe('first', () => {
  beforeEach(() => {
    ExplorerStates.clear()
  })

  test('a', () => {
    ExplorerStates.set(1, oldState, newState)
  })
})

describe('second', () => {
  test('b', () => {
    ExplorerStates.set(1, oldState, newState)
  })
})
`,
      errors: [{ line: 17, messageId: 'requireStateIsolation' }],
    },
    {
      code: `${imports}
test('a', () => {
  ExplorerStates.set(1, oldState, newState)
})

test('b', () => {
  ExplorerStates.set(1, oldState, newState)
  ExplorerStates.clear()
})
`,
      errors: [{ line: 10, messageId: 'requireStateIsolation' }],
    },
    {
      code: `${imports}
test.each([1, 2])('a %p', (uid) => {
  ExplorerStates.set(uid, oldState, newState)
})

test('b', () => {
  ExplorerStates.set(1, oldState, newState)
})
`,
      errors: [{ line: 10, messageId: 'requireStateIsolation' }],
    },
    {
      code: `${imports}
beforeAll(() => {
  ExplorerStates.clear()
})

test('a', () => {
  ExplorerStates.set(1, oldState, newState)
})

test('b', () => {
  ExplorerStates.set(1, oldState, newState)
})
`,
      errors: [{ line: 14, messageId: 'requireStateIsolation' }],
    },
  ],
  valid: [
    {
      code: `${imports}
beforeEach(() => {
  ExplorerStates.clear()
})

test('a', () => {
  ExplorerStates.set(1, oldState, newState)
})

test('b', () => {
  ExplorerStates.set(1, oldState, newState)
})
`,
    },
    {
      code: `${imports}
afterEach(() => {
  ExplorerStates.dispose(1)
})

test('a', () => {
  ExplorerStates.set(1, oldState, newState)
})

test('b', () => {
  ExplorerStates.set(1, oldState, newState)
})
`,
    },
    {
      code: `${imports}
test('a', () => {
  ExplorerStates.set(1, oldState, newState)
  expect(ExplorerStates.get(1)).toBeDefined()
})

test('b', () => {
  expect(ExplorerStates.get(1)).toBeUndefined()
})
`,
    },
    {
      code: `${imports}
describe('explorer', () => {
  afterEach(() => {
    ExplorerStates.reset()
  })

  test('a', () => {
    ExplorerStates.set(1, oldState, newState)
  })

  test('b', () => {
    ExplorerStates.set(1, oldState, newState)
  })
})
`,
    },
    {
      code: `${imports}
test('a', () => {
  ExplorerStates.clear()
  ExplorerStates.set(1, oldState, newState)
})

test('b', () => {
  ExplorerStates.reset()
  ExplorerStates.set(1, oldState, newState)
})
`,
    },
    {
      code: `${imports}
beforeEach(() => {
  jest.resetModules()
})

test('a', () => {
  ExplorerStates.set(1, oldState, newState)
})

test('b', () => {
  ExplorerStates.set(1, oldState, newState)
})
`,
    },
    {
      code: `${imports}
afterEach(() => {
  ExplorerStates.state.instances = Object.create(null)
})

test('a', () => {
  ExplorerStates.set(1, oldState, newState)
})

test('b', () => {
  ExplorerStates.set(1, oldState, newState)
})
`,
    },
    {
      code: `
import * as PlatformState from '../src/parts/PlatformState/PlatformState.ts'

test('a', () => {
  PlatformState.set(1)
})

test('b', () => {
  PlatformState.set(2)
})
`,
    },
    {
      code: `
test('a', () => {
  const ViewStates = new Map()
  ViewStates.set(1, state)
})

test('b', () => {
  const ViewStates = new Map()
  ViewStates.set(1, state)
})
`,
    },
    {
      code: `
import * as Registry from '../src/parts/Registry/Registry.ts'

test('a', () => {
  Registry.set(1, state, state)
})

test('b', () => {
  Registry.set(1, state, state)
})
`,
    },
  ],
})
