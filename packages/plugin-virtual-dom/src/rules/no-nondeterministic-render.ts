import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import { isVirtualDomNode } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow clocks and randomness in functions that build virtual-dom nodes',
  },
  messages: {
    noNondeterministicRender:
      'Do not call {{call}} while rendering. Read the value in a state update and render from state, so the same state always produces the same nodes.',
  },
  type: 'problem',
}

interface FunctionRecord {
  isRender: boolean
}

interface Candidate {
  readonly call: string
  readonly functions: readonly FunctionRecord[]
  readonly node: ESTree.Node
}

const nondeterministicMethods: Readonly<Record<string, readonly string[]>> = {
  crypto: ['getRandomValues', 'randomUUID'],
  Date: ['now'],
  Math: ['random'],
  performance: ['now'],
}

const getNondeterministicMethodCall = (node: ESTree.CallExpression): string | undefined => {
  const { callee } = node
  if (callee.type === 'Identifier' && callee.name === 'Date') {
    return 'Date()'
  }
  if (
    callee.type !== 'MemberExpression' ||
    callee.computed ||
    callee.object.type !== 'Identifier' ||
    callee.property.type !== 'Identifier' ||
    !Object.hasOwn(nondeterministicMethods, callee.object.name) ||
    !nondeterministicMethods[callee.object.name].includes(callee.property.name)
  ) {
    return undefined
  }
  return `${callee.object.name}.${callee.property.name}()`
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const functionStack: FunctionRecord[] = []
  const candidates: Candidate[] = []

  const enterFunction = (): void => {
    functionStack.push({ isRender: false })
  }

  const exitFunction = (): void => {
    functionStack.pop()
  }

  const addCandidate = (node: ESTree.Node, call: string): void => {
    if (functionStack.length > 0) {
      candidates.push({ call, functions: [...functionStack], node })
    }
  }

  return {
    ArrowFunctionExpression: enterFunction,
    'ArrowFunctionExpression:exit': exitFunction,
    CallExpression(node: ESTree.CallExpression): void {
      const call = getNondeterministicMethodCall(node)
      if (call) {
        addCandidate(node, call)
      }
    },
    FunctionDeclaration: enterFunction,
    'FunctionDeclaration:exit': exitFunction,
    FunctionExpression: enterFunction,
    'FunctionExpression:exit': exitFunction,
    NewExpression(node: ESTree.NewExpression): void {
      if (node.callee.type === 'Identifier' && node.callee.name === 'Date' && node.arguments.length === 0) {
        addCandidate(node, 'new Date()')
      }
    },
    ObjectExpression(node: ESTree.ObjectExpression): void {
      if (!isVirtualDomNode(node)) {
        return
      }
      for (const record of functionStack) {
        record.isRender = true
      }
    },
    'Program:exit'(): void {
      for (const candidate of candidates) {
        if (candidate.functions.every((record) => !record.isRender)) {
          continue
        }
        context.report({
          data: { call: candidate.call },
          messageId: 'noNondeterministicRender',
          node: candidate.node,
        })
      }
    },
  }
}
