import { RuleTester } from 'eslint'
import tseslint from 'typescript-eslint'
import * as rule from '../src/rules/no-line-state-mutation.ts'

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
})

const typescriptRuleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    parser: tseslint.parser,
    sourceType: 'module',
  },
})

const valid = [
  // The fixed tokenizer from lvce-editor/language-basics-json#168 and lvce-editor/language-basics-css#299.
  `
export const tokenizeLine = (line, lineState) => {
  let state = lineState.state
  const tokens = []
  const stack = [...lineState.stack]
  stack.push(State.AfterPropertyName)
  state = stack.pop() || State.TopLevelContent
  return {
    stack,
    state,
    tokens,
  }
}
`,
  // The fixed tokenizer from lvce-editor/language-basics-typescript#470.
  `
export const tokenizeLine = (line, lineState) => {
  let state = lineState.state
  // Copy the stack so the previous line's cached state stays unchanged.
  let stack = [...lineState.stack]
  stack.push(state)
  return { stack, state }
}
`,
  `
export const tokenizeLine = (line, lineState) => {
  const stack = lineState.stack.slice()
  stack.push(1)
  return { stack }
}
`,
  `
export const tokenizeLine = (line, lineState) => {
  const stack = Array.from(lineState.stack)
  stack.push(1)
  return { stack }
}
`,
  `
export const tokenizeLine = (line, lineState) => {
  const stack = structuredClone(lineState.stack)
  stack.length = 0
  return { stack }
}
`,
  `
export const tokenizeLine = (line, lineState) => {
  const { stack } = lineState
  const copy = [...stack]
  copy.push(1)
  return { stack: copy }
}
`,
  // From language-basics-shellscript: the set is copied before names are added.
  `
export const tokenizeLine = (line, lineState) => {
  const knownFunctionNames = new Set(lineState.knownFunctionNames)
  knownFunctionNames.add(line)
  return { knownFunctionNames, hasName: lineState.knownFunctionNames.has(line) }
}
`,
  // Reading the previous stack and returning it unchanged is fine.
  `
export const tokenizeLine = (line, lineState) => {
  const stack = lineState.stack
  const top = stack.at(-1)
  return { stack, state: top || lineState.state }
}
`,
  // Reassigning a local variable does not change the line state.
  `
export const tokenizeLine = (line, lineState) => {
  let state = lineState.state
  let index = lineState.index
  let stack = lineState.stack
  state = 2
  index++
  stack = [...stack, state]
  return { index, stack, state }
}
`,
  // Tokens and other values created in the function may be mutated.
  `
export const tokenizeLine = (line, lineState) => {
  const tokens = []
  tokens.push(1, 2)
  const next = { ...lineState }
  next.state = 2
  return { ...next, tokens }
}
`,
  // Other functions that happen to mutate a stack are not tokenizers.
  `
export const pushState = (stack, state) => {
  stack.push(state)
}
`,
  `
export const update = (line, state) => {
  state.stack.push(1)
}
`,
  // A line state that is not the second parameter is not the incoming state of tokenizeLine.
  `
export const createLineState = () => {
  const lineState = { stack: [] }
  lineState.stack.push(1)
  return lineState
}
`,
  `
export const tokenizeLine = (line) => {
  const stack = []
  stack.push(1)
  return { stack }
}
`,
]

const invalid = [
  // lvce-editor/language-basics-json#168 and lvce-editor/language-basics-css#299, before the fix.
  {
    code: `
export const tokenizeLine = (line, lineState) => {
  let state = lineState.state
  const tokens = []
  const stack = lineState.stack
  stack.push(State.AfterPropertyName)
  state = stack.pop() || State.TopLevelContent
  return {
    stack,
    state,
    tokens,
  }
}
`,
    errors: [
      {
        column: 17,
        data: { mutation: 'stack.push()', name: 'stack', text: 'lineState.stack' },
        endColumn: 32,
        line: 5,
        messageId: 'noLineStateAlias',
      },
    ],
  },
  // lvce-editor/language-basics-typescript#470, before the fix.
  {
    code: `
export const tokenizeLine = (line, lineState) => {
  let state = lineState.state
  let stack = lineState.stack
  if (stack.at(-1) === State.AfterParenthesizedType) {
    stack.pop()
  }
  stack.push(state)
  return { stack, state }
}
`,
    errors: [
      {
        data: { mutation: 'stack.pop()', name: 'stack', text: 'lineState.stack' },
        line: 4,
        messageId: 'noLineStateAlias',
      },
    ],
  },
  {
    code: `
export const tokenizeLine = (line, lineState) => {
  lineState.stack.push(1)
  return lineState
}
`,
    errors: [
      {
        data: { text: 'lineState.stack' },
        line: 3,
        messageId: 'noLineStateMutation',
      },
    ],
  },
  {
    code: `
export const tokenizeLine = (line, lineState) => {
  lineState.state = 2
  lineState.stack[0] = 1
  lineState.stack.length = 0
  lineState.depth++
  delete lineState.embeddedLanguage
  return lineState
}
`,
    errors: [
      { data: { text: 'lineState.state' }, line: 3, messageId: 'noLineStateMutation' },
      { data: { text: 'lineState.stack[0]' }, line: 4, messageId: 'noLineStateMutation' },
      { data: { text: 'lineState.stack.length' }, line: 5, messageId: 'noLineStateMutation' },
      { data: { text: 'lineState.depth' }, line: 6, messageId: 'noLineStateMutation' },
      { data: { text: 'lineState.embeddedLanguage' }, line: 7, messageId: 'noLineStateMutation' },
    ],
  },
  {
    code: `
export const tokenizeLine = (line, lineState) => {
  const stack = lineState.stack || []
  stack[stack.length] = 1
  return { stack }
}
`,
    errors: [
      {
        data: { mutation: 'stack[stack.length]', name: 'stack', text: 'lineState.stack' },
        messageId: 'noLineStateAlias',
      },
    ],
  },
  {
    code: `
export const tokenizeLine = (line, lineState) => {
  const stack = lineState.stack
  stack.length = 0
  return { stack }
}
`,
    errors: [
      {
        data: { mutation: 'stack.length', name: 'stack', text: 'lineState.stack' },
        messageId: 'noLineStateAlias',
      },
    ],
  },
  {
    code: `
export const tokenizeLine = (line, lineState) => {
  const { stack, state } = lineState
  stack.push(state)
  return { stack, state }
}
`,
    errors: [
      {
        data: { mutation: 'stack.push()', name: 'stack', text: 'lineState.stack' },
        line: 3,
        messageId: 'noLineStateAlias',
      },
    ],
  },
  {
    code: `
export const tokenizeLine = (line, lineState) => {
  let stack
  stack = lineState.stack
  stack.splice(0, 1)
  return { stack }
}
`,
    errors: [
      {
        data: { mutation: 'stack.splice()', name: 'stack', text: 'lineState.stack' },
        line: 4,
        messageId: 'noLineStateAlias',
      },
    ],
  },
  {
    code: `
export const tokenizeLine = (line, lineState) => {
  const knownFunctionNames = lineState.knownFunctionNames
  knownFunctionNames.add(line)
  return { knownFunctionNames }
}
`,
    errors: [
      {
        data: { mutation: 'knownFunctionNames.add()', name: 'knownFunctionNames', text: 'lineState.knownFunctionNames' },
        messageId: 'noLineStateAlias',
      },
    ],
  },
  // The mutation is also found through a second local name and inside a nested function.
  {
    code: `
export const tokenizeLine = (line, lineState) => {
  const previous = lineState
  const stack = previous.stack
  const enter = (state) => {
    stack.push(state)
  }
  enter(1)
  return { stack }
}
`,
    errors: [
      {
        data: { mutation: 'stack.push()', name: 'previous', text: 'lineState' },
        line: 3,
        messageId: 'noLineStateAlias',
      },
    ],
  },
  // Any function whose second parameter is named lineState is treated as a tokenizer.
  {
    code: `
function tokenizeLineInternal(line, lineState, offset) {
  const stack = lineState.stack
  stack.push(1)
  return { stack }
}
`,
    errors: [{ messageId: 'noLineStateAlias' }],
  },
  // tokenizeLine is checked whatever its second parameter is called.
  {
    code: `
export function tokenizeLine(line, previousState) {
  const stack = previousState.stack
  stack.unshift(1)
  return { stack }
}
`,
    errors: [
      {
        data: { mutation: 'stack.unshift()', name: 'stack', text: 'previousState.stack' },
        messageId: 'noLineStateAlias',
      },
    ],
  },
]

ruleTester.run('no-line-state-mutation', rule, {
  invalid,
  valid,
})

typescriptRuleTester.run('no-line-state-mutation (typescript)', rule, {
  invalid: [
    {
      code: `
export const tokenizeLine = (line: string, lineState: LineState): LineState => {
  const stack = lineState.stack as number[]
  stack!.push(1)
  return { ...lineState, stack }
}
`,
      errors: [{ messageId: 'noLineStateAlias' }],
    },
    {
      code: `
export const tokenizeLine = (line: string, lineState: LineState): LineState => {
  lineState.stack!.push(1)
  return lineState
}
`,
      errors: [{ messageId: 'noLineStateMutation' }],
    },
  ],
  valid: [
    `
export const tokenizeLine = (line: string, lineState: LineState): LineState => {
  const stack: number[] = [...lineState.stack]
  stack.push(1)
  return { ...lineState, stack }
}
`,
  ],
})
