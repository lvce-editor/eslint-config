import type { Rule } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow waiting for real time with setTimeout or setInterval in unit tests',
  },
  messages: {
    noRealTimers:
      'Do not wait for real time with {{name}} in unit tests; it makes tests slow and flaky. Await the promise or event under test instead.',
  },
  type: 'problem',
}

const timerNames = new Set(['setInterval', 'setTimeout'])

const globalObjectNames = new Set(['globalThis', 'self', 'window'])

const getTimerName = (node: ESTree.CallExpression): string | undefined => {
  const { callee } = node
  if (callee.type === 'Identifier' && timerNames.has(callee.name)) {
    return callee.name
  }
  if (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.object.type === 'Identifier' &&
    globalObjectNames.has(callee.object.name) &&
    callee.property.type === 'Identifier' &&
    timerNames.has(callee.property.name)
  ) {
    return callee.property.name
  }
  return undefined
}

// jest.useFakeTimers() or vi.useFakeTimers(): setTimeout no longer waits for real time in that file.
const isUseFakeTimersCall = (node: ESTree.CallExpression): boolean => {
  const { callee } = node
  return (
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    callee.object.type === 'Identifier' &&
    (callee.object.name === 'jest' || callee.object.name === 'vi') &&
    callee.property.type === 'Identifier' &&
    callee.property.name === 'useFakeTimers'
  )
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const candidates: { readonly name: string; readonly node: ESTree.CallExpression }[] = []
  let usesFakeTimers = false

  return {
    CallExpression(node: ESTree.CallExpression): void {
      if (isUseFakeTimersCall(node)) {
        usesFakeTimers = true
        return
      }
      const name = getTimerName(node)
      if (name) {
        candidates.push({ name, node })
      }
    },
    'Program:exit'(): void {
      if (usesFakeTimers) {
        return
      }
      for (const { name, node } of candidates) {
        context.report({
          data: { name },
          messageId: 'noRealTimers',
          node: node.callee,
        })
      }
    },
  }
}
