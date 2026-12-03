import type { Rule } from 'eslint'
import type * as ESTree from 'estree'

export const meta: Rule.RuleMetaData = {
  docs: {
    description: 'Disallow .first() and .last() on E2E locators',
  },
  messages: {
    noFirstLast:
      'Do not use .{{method}}(); it hides duplicate elements. Make the selector unique, or use .nth(index) assigned to a descriptive variable.',
  },
  type: 'suggestion',
}

const isFirstOrLastCall = (
  node: ESTree.CallExpression,
): node is ESTree.SimpleCallExpression & { callee: ESTree.MemberExpression & { property: ESTree.Identifier } } => {
  return (
    node.arguments.length === 0 &&
    node.callee.type === 'MemberExpression' &&
    !node.callee.computed &&
    node.callee.property.type === 'Identifier' &&
    (node.callee.property.name === 'first' || node.callee.property.name === 'last')
  )
}

export const create = (context: Rule.RuleContext): Rule.RuleListener => {
  return {
    CallExpression(node: ESTree.CallExpression): void {
      if (!isFirstOrLastCall(node)) {
        return
      }
      context.report({
        data: { method: node.callee.property.name },
        messageId: 'noFirstLast',
        node: node.callee.property,
      })
    },
  }
}
