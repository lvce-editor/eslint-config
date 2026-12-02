import type { Rule } from 'eslint'
import type * as ESTree from 'estree'
import type { FunctionNode } from './ast.ts'
import { getChildNodes, isFunctionNode, isNode } from './ast.ts'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Require E2E tests to contain at least one assertion',
  },
  messages: {
    emptyTest: 'Remove empty placeholder tests. Track deferred work in an issue instead.',
    requireAssertion: 'E2E tests must contain an assertion, such as expect(...), a should* API call, or an assert*/waitFor* helper.',
  },
  schema: [
    {
      additionalProperties: false,
      properties: {
        assertionFunctions: {
          items: { type: 'string' },
          type: 'array',
        },
      },
      type: 'object',
    },
  ],
  type: 'problem',
}

const assertionNamePattern = /^(?:assert|expect|should|verify|waitFor)(?:$|[A-Z_])/

const wrapperExpressionTypes = new Set(['TSAsExpression', 'TSNonNullExpression', 'TSSatisfiesExpression'])

const getCalleeName = (callee: ESTree.Node): string | undefined => {
  if (callee.type === 'Identifier') {
    return callee.name
  }
  if (callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier') {
    return callee.property.name
  }
  return undefined
}

const unwrapExpression = (node: ESTree.Node | null | undefined): ESTree.Node | undefined => {
  let current: unknown = node
  while (isNode(current) && wrapperExpressionTypes.has(current.type)) {
    current = (current as unknown as { readonly expression: unknown }).expression
  }
  return isNode(current) ? current : undefined
}

const getTestFunction = (node: ESTree.ExportNamedDeclaration): FunctionNode | undefined => {
  const { declaration } = node
  if (declaration?.type === 'FunctionDeclaration') {
    return declaration.id?.name === 'test' ? declaration : undefined
  }
  if (declaration?.type !== 'VariableDeclaration') {
    return undefined
  }
  for (const declarator of declaration.declarations) {
    if (declarator.id.type === 'Identifier' && declarator.id.name === 'test') {
      const init = unwrapExpression(declarator.init)
      return isFunctionNode(init) ? init : undefined
    }
  }
  return undefined
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  const { visitorKeys } = context.sourceCode
  const [options] = context.options as [{ readonly assertionFunctions?: readonly string[] }?]
  const assertionFunctions = new Set(options?.assertionFunctions)

  const isAssertionCall = (node: ESTree.Node): boolean => {
    if (node.type !== 'CallExpression') {
      return false
    }
    // A helper that receives expect, such as pressEscapeUntilHidden(KeyBoard, expect, dialog), asserts on the test's behalf.
    if (node.arguments.some((argument) => argument.type === 'Identifier' && argument.name === 'expect')) {
      return true
    }
    const name = getCalleeName(node.callee)
    return name !== undefined && (assertionNamePattern.test(name) || assertionFunctions.has(name))
  }

  // An explicit throw, such as if (!log.includes(message)) throw new Error(...), is a manual assertion.
  const containsAssertion = (node: ESTree.Node): boolean => {
    return node.type === 'ThrowStatement' || isAssertionCall(node) || getChildNodes(node, visitorKeys).some(containsAssertion)
  }

  return {
    ExportNamedDeclaration(node: ESTree.ExportNamedDeclaration): void {
      const testFunction = getTestFunction(node)
      if (!testFunction) {
        return
      }
      const { body } = testFunction
      if (body.type === 'BlockStatement' && body.body.length === 0) {
        context.report({
          messageId: 'emptyTest',
          node: testFunction,
        })
        return
      }
      if (containsAssertion(body)) {
        return
      }
      context.report({
        messageId: 'requireAssertion',
        node: testFunction,
      })
    },
  }
}
